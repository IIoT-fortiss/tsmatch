"""
Read IoT-LAB credentials from ~/.iotlabrc (standard iotlabcli credential file).
Format:
    [DEFAULT]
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

    cfg = configparser.ConfigParser()
    cfg.read(rc_path)

    try:
        # iotlabcli standard format uses [iotlabrc]; fall back to [DEFAULT]
        section = "iotlabrc" if cfg.has_section("iotlabrc") else "DEFAULT"
        username = cfg[section].get("username", "")
        password = cfg[section].get("password", "")
        if username and password:
            logging.info(f"[Auth] Loaded IoT-LAB credentials from {rc_path}")
        return username, password
    except Exception as e:
        logging.warning(f"[Auth] Could not parse {rc_path}: {e}")
        return "", ""
