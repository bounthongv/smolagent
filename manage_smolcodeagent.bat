@echo off
echo SmolCodeAgent Management Script
echo 1. Start SmolCodeAgentService (Python)
echo 2. Stop SmolCodeAgentService 
echo 3. Open App in Browser
echo 4. Exit
set /p choice=Enter your choice (1-4): 

if %choice%==1 (
    echo Starting SmolCodeAgentService...
    net start SmolCodeAgentService
    echo Starting SmolCodeAgent Service...
    net start SmolCodeAgentService
    pause
    cls
    call %0
)

if %choice%==2 (
    echo Stopping SmolCodeAgentService...
    net stop SmolCodeAgentService
    echo Stopping SmolCodeAgentService...
    net stop SmolCodeAgentService
    echo Services stopped. Press any key to return to the menu.
    pause
    cls
    call %0
)

if %choice%==3 (
    echo Opening SmolCodeAgent in browser...
    start http://localhost:5000
    echo Press any key to return to the menu.
    pause
    cls
    call %0
)

if %choice%==4 (
    echo Exiting...
    exit
)

echo Invalid choice. Press any key to try again.
pause
cls
call %0