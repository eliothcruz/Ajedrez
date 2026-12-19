@echo off
rem Abre Reyes Tramposos en tu navegador. Deja esta ventana abierta mientras juegas; ciérrala al terminar.
cd /d "%~dp0"
start "" http://localhost:8766/
python -m http.server 8766 --bind 127.0.0.1
