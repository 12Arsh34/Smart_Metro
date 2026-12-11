"""Shared Line 1 monitoring position plus an optional development-only CSV fixture."""
import json
import os
import threading

import pandas as pd

import config

_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
_FIXTURE_PATH = os.path.join(_BACKEND_DIR, "data", "coach_loads_fixture.csv")


class StationSimulator:
    """Keeps route position in one backend instance; it never represents train dispatch."""

    def __init__(self, station_config_path=None, coach_fixture_path=None):
        self.lock = threading.RLock()
        with open(station_config_path or config.STATION_CONFIG_PATH, encoding="utf-8") as stream:
            self.line = json.load(stream)
        self.stations = list(self.line["stations"])
        if len(self.stations) != 12 or len(set(self.stations)) != 12:
            raise ValueError("Line 1 configuration must contain exactly 12 unique stations")
        self.direction = self.line.get("default_direction", "GHATKOPAR_TO_VERSOVA")
        self._index = 0
        self._previous_index = None
        self._fixture = None
        if config.DATA_SOURCE == "simulation" or os.getenv("APP_ENV", "development") != "production":
            fixture_path = coach_fixture_path or _FIXTURE_PATH
            self._fixture = pd.read_csv(fixture_path)
            if len(self._fixture) != len(self.stations):
                raise ValueError("Development coach fixture must have one row per configured station")

    @property
    def step(self):
        return 1 if self.direction == "GHATKOPAR_TO_VERSOVA" else -1

    @property
    def current_index(self):
        return self._index

    @property
    def total_stations(self):
        return len(self.stations)

    @property
    def at_final_station(self):
        return not (0 <= self._index + self.step < self.total_stations)

    @property
    def previous_station_name(self):
        index = self._index - self.step
        return self.stations[index] if 0 <= index < self.total_stations else None

    @property
    def next_station_name(self):
        index = self._index + self.step
        return self.stations[index] if 0 <= index < self.total_stations else None

    def get_station_name(self, index):
        return self.stations[index] if 0 <= index < self.total_stations else None

    def get_current_row(self):
        row = {"Station": self.stations[self._index]}
        if self._fixture is not None:
            row.update(self._fixture.iloc[self._index].to_dict())
        return row

    def get_previous_row(self):
        if self._fixture is None or self._previous_index is None:
            return None
        row = {"Station": self.stations[self._previous_index]}
        row.update(self._fixture.iloc[self._previous_index].to_dict())
        return row

    def advance(self):
        with self.lock:
            target = self._index + self.step
            if not 0 <= target < self.total_stations:
                return False
            self._previous_index, self._index = self._index, target
            return True

    def retreat(self):
        with self.lock:
            target = self._index - self.step
            if not 0 <= target < self.total_stations:
                return False
            self._previous_index, self._index = self._index, target
            return True

    def reset(self):
        with self.lock:
            self._index = 0 if self.step == 1 else self.total_stations - 1
            self._previous_index = None

    def select_station(self, name):
        if not isinstance(name, str):
            return False
        lookup = {station.casefold(): i for i, station in enumerate(self.stations)}
        target = lookup.get(name.strip().casefold())
        if target is None:
            return False
        with self.lock:
            self._previous_index, self._index = self._index, target
        return True

    def set_direction(self, direction):
        if direction not in self.line["directions"]:
            return False
        with self.lock:
            self.direction = direction
        return True
