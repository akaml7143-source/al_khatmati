#!/usr/bin/env python3
"""Verify the packaged APK manifest has the expected non-resizable policy."""
from __future__ import annotations

import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ANDROID = f"{{{ANDROID_NS}}}"

def fail(message: str) -> None:
    raise SystemExit(f"APK manifest verification failed: {message}")

if len(sys.argv) != 2:
    fail("usage: verify-apk-window-mode.py <apkanalyzer-manifest.xml>")

manifest_path = Path(sys.argv[1])
if not manifest_path.is_file() or manifest_path.stat().st_size == 0:
    fail("apkanalyzer did not emit a manifest XML file")

try:
    root = ET.parse(manifest_path).getroot()
except (ET.ParseError, OSError) as exc:
    fail(f"could not parse packaged manifest: {exc}")

application = root.find("application")
if application is None:
    fail("packaged manifest has no application element")

if application.attrib.get(ANDROID + "resizeableActivity") != "false":
    fail("application-level android:resizeableActivity is not false")

expected_property = "android.window.PROPERTY_COMPAT_ALLOW_RESIZEABLE_ACTIVITY_OVERRIDES"
property_node = next(
    (node for node in list(application)
     if node.tag.endswith("property")
     and node.attrib.get(ANDROID + "name") == expected_property),
    None,
)
if property_node is None or property_node.attrib.get(ANDROID + "value") != "false":
    fail("Android manufacturer resizability compatibility override is not disabled")

size_changes = next(
    (node for node in list(application)
     if node.tag.endswith("meta-data")
     and node.attrib.get(ANDROID + "name") == "android.supports_size_changes"),
    None,
)
if size_changes is None or size_changes.attrib.get(ANDROID + "value") != "true":
    fail("android.supports_size_changes must be true to prevent size-compat letterboxing")

activities = [
    node for node in application.iter()
    if node.tag.endswith("activity")
]
launcher = None
for activity in activities:
    is_main = False
    for intent_filter in activity:
        if not intent_filter.tag.endswith("intent-filter"):
            continue
        actions = {
            node.attrib.get(ANDROID + "name")
            for node in intent_filter
            if node.tag.endswith("action")
        }
        categories = {
            node.attrib.get(ANDROID + "name")
            for node in intent_filter
            if node.tag.endswith("category")
        }
        if "android.intent.action.MAIN" in actions and "android.intent.category.LAUNCHER" in categories:
            is_main = True
            break
    if is_main:
        launcher = activity
        break

if launcher is None:
    fail("packaged APK has no launcher activity")

if launcher.attrib.get(ANDROID + "resizeableActivity") != "false":
    fail("launcher activity is still resizable")

if launcher.attrib.get(ANDROID + "supportsPictureInPicture") != "false":
    fail("launcher activity still supports picture-in-picture")

print("PASS: final APK manifest opts out of manufacturer resizability overrides.")
print("PASS: application and launcher are non-resizable, support size changes, and disable picture-in-picture.")
