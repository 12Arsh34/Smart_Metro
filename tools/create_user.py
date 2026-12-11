"""Create or update a locally stored SmartMetro account without putting credentials in source."""
import argparse
import getpass
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from werkzeug.security import generate_password_hash

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("role", choices=("ADMIN", "USER"))
    args = parser.parse_args()
    password = getpass.getpass("Password (minimum 12 characters): ")
    if len(password) < 12:
        parser.error("Password must contain at least 12 characters")
    path = Path(os.getenv("USER_STORE_PATH", ROOT / "backend" / "data" / "users.json"))
    if not path.is_absolute():
        path = ROOT / path
    try:
        accounts = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        accounts = {}
    email = args.email.strip().lower()
    accounts[email] = {"email": email, "role": args.role,
                       "password_hash": generate_password_hash(password)}
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(accounts, indent=2) + "\n", encoding="utf-8")
    os.replace(temp, path)
    print(f"Saved {args.role} account for {email} in {path}")


if __name__ == "__main__":
    main()
