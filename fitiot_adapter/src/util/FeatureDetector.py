"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Maps FIT IoT-LAB sensor readings to TSMatch feature types and parses
the several serial output formats produced by common M3/A8-M3 firmwares.
"""

import json
import re
import logging

# Canonical TSMatch feature names mapped to the keywords that identify them
# in sensor names, firmware labels, and unit strings.
FEATURE_MAP = {
    "Temperature": {
        "keywords": ["temperature", "temp"],
        "unit": "°C",
        "unit_name": "DegreeCelsius",
        "unit_symbol": "degC",
        "unit_def": "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#DegreeCelsius",
        "sensor_name": "Temperature Sensor",
        "description": "Sensor measuring temperature values",
    },
    "Humidity": {
        "keywords": ["humidity", "hum", "relative_humidity"],
        "unit": "%",
        "unit_name": "percentage",
        "unit_symbol": "%",
        "unit_def": "http://qudt.org/schema/qudt/qudt:integerPercentage",
        "sensor_name": "Humidity Sensor",
        "description": "Sensor measuring relative humidity levels",
    },
    "Pressure": {
        "keywords": ["pressure", "pres", "press"],
        "unit": "hPa",
        "unit_name": "HectoPascal",
        "unit_symbol": "hPa",
        "unit_def": "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#Millibar",
        "sensor_name": "Pressure Sensor",
        "description": "Sensor measuring atmospheric pressure",
    },
    "Light": {
        "keywords": ["light", "lux", "illuminance", "illum"],
        "unit": "lux",
        "unit_name": "Lux",
        "unit_symbol": "lx",
        "unit_def": "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#Lux",
        "sensor_name": "Light Sensor",
        "description": "Sensor measuring illuminance",
    },
}

# M3 node architecture → sensors it exposes
# LPS331AP:  Temperature + Pressure
# ISL29020:  Light
# SHT21:     Temperature + Humidity (present on some board variants)
M3_SENSORS = ["Temperature", "Pressure", "Light", "Humidity"]
A8_M3_SENSORS = M3_SENSORS  # A8-M3 carries the same M3 co-processor


def feature_from_label(label: str) -> str | None:
    """
    Return the canonical TSMatch feature name for a firmware label string,
    or None if unrecognised.

    Examples:
        "temperature"        → "Temperature"
        "hum"                → "Humidity"
        "Pressure: 1013 hPa" → "Pressure"
    """
    low = label.lower()
    for feature, meta in FEATURE_MAP.items():
        for kw in meta["keywords"]:
            if kw in low:
                return feature
    return None


def features_for_arch(arch: str) -> list[str]:
    """
    Return the list of TSMatch features available on a given node architecture.
    """
    arch_low = arch.lower()
    if "a8" in arch_low:
        return list(A8_M3_SENSORS)
    if "m3" in arch_low:
        return list(M3_SENSORS)
    # nRF52840 boards have temperature and light at minimum
    return ["Temperature", "Light"]


def parse_serial_line(data: str, fmt: str = "auto") -> dict[str, float]:
    """
    Parse the data portion of a serial aggregator line into a
    {feature: value} dict.

    Supported formats:
      json       – {"temperature": 23.5, "hum": 65.0}
      riot_shell – "Temperature: 23.50 °C\nRelative humidity: 65 %"
                   (multi-field lines are returned merged)
      csv        – "23.5,65.0" (order: temp, hum) or labelled "T=23.5,H=65"
      auto       – tries json → riot_shell → csv in order
    """
    result = {}
    if fmt in ("json", "auto"):
        result = _try_json(data)
        if result or fmt == "json":
            return result
    if fmt in ("riot_shell", "auto"):
        result = _try_riot_shell(data)
        if result or fmt == "riot_shell":
            return result
    if fmt in ("csv", "auto"):
        result = _try_csv(data)
    return result


# ── private parsers ──────────────────────────────────────────────────────────

def _try_json(data: str) -> dict[str, float]:
    try:
        obj = json.loads(data)
        if not isinstance(obj, dict):
            return {}
        out = {}
        for key, val in obj.items():
            feature = feature_from_label(str(key))
            if feature:
                try:
                    out[feature] = float(val)
                except (TypeError, ValueError):
                    pass
        return out
    except (json.JSONDecodeError, Exception):
        return {}


# Matches lines like "Temperature: 23.50 °C" or "temperature : 23.5"
_RIOT_RE = re.compile(
    r'(?P<label>[a-zA-Z][a-zA-Z_ ]+?)\s*[:=]\s*(?P<value>[-+]?\d+\.?\d*)',
    re.IGNORECASE,
)


def _try_riot_shell(data: str) -> dict[str, float]:
    out = {}
    for m in _RIOT_RE.finditer(data):
        feature = feature_from_label(m.group("label"))
        if feature:
            try:
                out[feature] = float(m.group("value"))
            except ValueError:
                pass
    return out


def _try_csv(data: str) -> dict[str, float]:
    # Labelled: T=23.5,H=65 or T:23.5 H:65
    out = _try_riot_shell(data.replace(",", " "))
    if out:
        return out
    # Positional: 23.5,65 — assume Temperature, Humidity
    parts = data.split(",")
    features_order = ["Temperature", "Humidity", "Pressure", "Light"]
    result = {}
    for i, p in enumerate(parts):
        if i >= len(features_order):
            break
        try:
            result[features_order[i]] = float(p.strip())
        except ValueError:
            pass
    return result
