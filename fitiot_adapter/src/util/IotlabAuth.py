"""
Read IoT-LAB credentials from ~/.iotlabrc (standard iotlabcli credential file).
Handles two formats:

  Sectioned (written by iotlab-auth):
    [iotlabrc]
    username = csofia
    password = secret

  Flat (written manually or by older tools):
    username = csofia
    password = secret

This keeps the password out of .env files and project configuration.
"""

import configparser
import logging
import os


def read_iotlabrc() -> tuple[str, str]:
    """
    Return (username, password) from ~/.iotlabrc, or ("", "") if not found.
    """
    rc_path = os.path.expanduser("~/.iotlabrc")
    if not os.path.isfile(rc_path):
        return "", ""

    # Try configparser first (handles [iotlabrc] and [DEFAULT] sections)
    cfg = configparser.ConfigParser()
    cfg.read(rc_path)
    try:
        section = "iotlabrc" if cfg.has_section("iotlabrc") else "DEFAULT"
        username = cfg[section].get("username", "")
        password = cfg[section].get("password", "")
        if username and password:
            logging.info(f"[Auth] Loaded IoT-LAB credentials from {rc_path}")
            return username, password
    except Exception:
        pass

    # Fallback: flat key=value file with no section header
    try:
        kv: dict[str, str] = {}
        with open(rc_path) as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" in line:
                    k, _, v = line.partition("=")
                    kv[k.strip().lower()] = v.strip()
        username = kv.get("username", "")
        password = kv.get("password", "")
        if username and password:
            logging.info(f"[Auth] Loaded IoT-LAB credentials from {rc_path} (flat format)")
            return username, password
    except Exception as e:
        logging.warning(f"[Auth] Could not parse {rc_path}: {e}")

    logging.warning(f"[Auth] {rc_path} exists but contains no username/password")
    return "", ""
