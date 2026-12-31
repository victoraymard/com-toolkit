@echo off
rem Windows : double-clic. Python 3 doit etre installe (python.org).
cd /d "%~dp0"
py -3 hub\serveur.py --ouvrir || python hub\serveur.py --ouvrir
pause
