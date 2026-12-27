@echo off
title OS exam website - keep this window open
cd /d "%~dp0"
echo Keep this window open while you study. Close it to stop the website.
start "" http://localhost:8090
python server.py
