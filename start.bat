@echo off
chcp 936 >nul 2>nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "ROOT=%CD%"
set "PY=%ROOT%\.venv\Scripts\python.exe"
REM 与 Python 输出到控制台的编码保持一致，避免中文乱码
set "PYTHONIOENCODING=gbk"

echo ================================================
echo   辰光 Agent 平台 - 一键启动
echo   数据库: SQLite   缓存: fakeredis  (无需 Docker)
echo ================================================
echo.

REM ==================== 1. 查找 Python ====================
echo [1/6] 检查 Python 运行环境 ...
set "SYS_PY="
for %%V in (3.13 3.12 3.11 3.10) do (
    if not defined SYS_PY (
        py -%%V -c "import sys" >nul 2>&1
        if not errorlevel 1 set "SYS_PY=py -%%V"
    )
)
if not defined SYS_PY (
    py -3 -c "import sys; sys.exit(0 if sys.version_info[:2] >= (3, 10) else 1)" >nul 2>&1
    if not errorlevel 1 set "SYS_PY=py -3"
)
if not defined SYS_PY (
    python -c "import sys; sys.exit(0 if sys.version_info[:2] >= (3, 10) else 1)" >nul 2>&1
    if not errorlevel 1 set "SYS_PY=python"
)

if not defined SYS_PY (
    echo.
    echo [错误] 未找到 Python 3.10 或更高版本。
    echo        请到 https://www.python.org/downloads/ 下载安装 Python 3.13，
    echo        安装时勾选 "Add python.exe to PATH"，安装完成后重新运行本脚本。
    echo.
    pause
    exit /b 1
)
echo       使用解释器: !SYS_PY!

REM ==================== 2. 虚拟环境 ====================
echo [2/6] 准备虚拟环境 ...
set "VENV_OK=0"
if exist "%PY%" (
    "%PY%" -c "import sys; sys.exit(0 if sys.version_info[:2] >= (3, 10) else 1)" >nul 2>&1
    if not errorlevel 1 set "VENV_OK=1"
)

if "!VENV_OK!"=="1" (
    echo       虚拟环境已就绪
) else (
    if exist "%ROOT%\.venv" (
        echo       现有虚拟环境不可用，正在重建 ...
        rmdir /s /q "%ROOT%\.venv"
    ) else (
        echo       首次运行，正在创建虚拟环境 .venv ...
    )
    %SYS_PY% -m venv "%ROOT%\.venv"
    if errorlevel 1 (
        echo.
        echo [错误] 虚拟环境创建失败，请确认 Python 安装完整。
        pause
        exit /b 1
    )
    echo       虚拟环境创建完成
)

REM ==================== 3. 后端依赖 ====================
echo [3/6] 检查后端依赖 ...
"%PY%" -c "import fastapi, uvicorn, aiosqlite, fakeredis, alembic, sqlalchemy, minio, pydantic_settings, loguru, jwt, bcrypt, captcha, PIL" >nul 2>&1
if errorlevel 1 (
    echo       正在安装后端依赖，首次运行需要几分钟，请耐心等待 ...
    "%PY%" -m pip install --disable-pip-version-check --timeout 60 --retries 3 -r requirements.txt
    if errorlevel 1 (
        echo       默认源安装失败，改用清华大学镜像重试 ...
        "%PY%" -m pip install --disable-pip-version-check --timeout 60 --retries 3 -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
    )
    if errorlevel 1 (
        echo.
        echo [错误] 后端依赖安装失败，请检查网络后重试。
        echo        也可手动执行: .venv\Scripts\python.exe -m pip install -r requirements.txt
        echo.
        pause
        exit /b 1
    )
)
echo       后端依赖检查通过

REM ==================== 4. 数据库 ====================
echo [4/6] 准备数据库 ...
"%PY%" bootstrap_db.py
if errorlevel 1 (
    echo.
    echo [错误] 数据库初始化失败，请查看上方日志。
    pause
    exit /b 1
)

REM ==================== 5. 前端依赖 ====================
echo [5/6] 检查前端依赖 ...
where node >nul 2>&1
if errorlevel 1 (
    echo.
    echo [错误] 未检测到 Node.js，请安装 Node.js 18 或更高版本: https://nodejs.org/
    pause
    exit /b 1
)
if not exist "%ROOT%\app\node_modules\.bin\vite.cmd" (
    echo       首次运行，正在安装 npm 依赖，请耐心等待 ...
    pushd "%ROOT%\app"
    call npm.cmd install
    popd
    if errorlevel 1 (
        echo.
        echo [错误] npm 依赖安装失败，请确认 Node.js 版本不低于 18。
        pause
        exit /b 1
    )
) else (
    echo       前端依赖已就绪
)

REM ==================== 6. 启动服务 ====================
echo [6/6] 启动服务 ...

call :port_busy 8080
if "!BUSY!"=="1" (
    echo       端口 8080 已被占用，跳过后端启动（可能已经在运行）
) else (
    start "辰光Agent-后端 8080" cmd /k "cd /d ""%ROOT%"" && ""%PY%"" -m uvicorn src.main:app --host 127.0.0.1 --port 8080"
    echo       后端启动中 ...
)

call :port_busy 5173
if "!BUSY!"=="1" (
    echo       端口 5173 已被占用，跳过前端启动（可能已经在运行）
) else (
    start "辰光Agent-前端 5173" cmd /k "cd /d ""%ROOT%\app"" && npm.cmd run dev"
    echo       前端启动中 ...
)

echo.
echo       等待服务就绪 ...
"%PY%" wait_ready.py 120
set "READY=!ERRORLEVEL!"

echo.
echo ================================================
echo   后端 API 文档: http://localhost:8080/docs
echo   健康检查:      http://localhost:8080/health
echo   前端界面:      http://localhost:5173
echo   默认账号:      admin / 123456
echo.
if "!READY!"=="0" (
    echo   启动完成，正在打开浏览器 ...
    start "" "http://localhost:5173"
) else (
    echo   部分服务未能就绪，请查看对应的命令行窗口排查错误。
)
echo.
echo   启动说明: docs\deployment\项目启动说明书.md
echo   停止服务: 直接关闭对应的命令行窗口即可
echo ================================================
echo.
pause
exit /b 0

REM ==================== 子程序：检查端口占用 ====================
:port_busy
set "BUSY=0"
netstat -ano | findstr /R /C:":%~1 .*LISTENING" >nul 2>&1
if not errorlevel 1 set "BUSY=1"
exit /b 0
