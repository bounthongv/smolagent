@echo off
echo Starting SmolCodeAgent...

d:
cd d:\smolagent

echo Activating virtual environment...
call agvenv\Scripts\activate
if errorlevel 1 (
    echo Failed to activate virtual environment. Ensure agvenv exists at d:\smolagent\agvenv.
    pause
    exit /b 1
)

echo Starting SmolCodeAgent Flask app with Waitress...
cd app
python -m waitress --host=0.0.0.0 --port=5000 --threads=4 main:app
if errorlevel 1 (
    echo Failed to start the Flask app. Check the error messages above.
    pause
    exit /b 1
)

echo SmolCodeAgent is running on http://localhost:5000
pause