#!/usr/bin/env python3
"""Paths and local env for the Docking's Desk scripts.

The live bot keeps posts, levels, and logs in a data directory and uses a
Telegram token from the environment. This module only resolves those
locations. It does not read chat ids, and it never prints secret values.

A `.env` file is loaded if one is present. Existing environment variables
win, so a shell export is never overwritten.
"""
import os

_LOADED = False


def load_dotenv() -> None:
    """Load the first `.env` found. Does not override existing variables."""
    global _LOADED
    if _LOADED:
        return
    _LOADED = True
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.dirname(here)
    candidates = (
        os.path.join(os.getcwd(), ".env"),
        os.path.join(here, ".env"),
        os.path.join(root, ".env"),
    )
    for path in candidates:
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as handle:
            for raw in handle:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
        return


def data_dir() -> str:
    """Directory of levels JSON and posts_log.csv.

    Live default: /workspace/x_posts. Point DOCKING_DATA_DIR at
    workflow/examples to replay the sample day.
    """
    load_dotenv()
    return os.path.abspath(os.environ.get("DOCKING_DATA_DIR", "/workspace/x_posts"))


def relay_script() -> str:
    """Host helper that keeps the Telegram relay up. Not part of this repo."""
    load_dotenv()
    return os.environ.get("DOCKING_RELAY_SCRIPT", "/workspace/alerts/start_relay.sh")


def post_kit() -> str:
    """Host helper that hands a draft to the human. Not part of this repo."""
    load_dotenv()
    return os.environ.get("DOCKING_POST_KIT", "/workspace/alerts/post_kit.sh")
