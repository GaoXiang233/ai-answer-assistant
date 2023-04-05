@echo off
REM 学习助手启动脚本 (Windows版本)
REM 基于NVIDIA NeMo Agent Toolkit

echo 🚀 启动超级个性化学习伴侣Agent...

REM 检查Python环境
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python 未安装，请先安装Python 3.10+
    pause
    exit /b 1
)

REM 检查AIQ是否安装
python -c "import aiq; print('AIQ已安装')" >nul 2>&1
if errorlevel 1 (
    echo ❌ AIQ 未安装，请先运行 install.bat
    pause
    exit /b 1
)

REM 创建数据目录
if not exist "data" mkdir data
if not exist "data\vector_db" mkdir data\vector_db
if not exist "data\documents" mkdir data\documents

REM 检查配置文件
if not exist "configs\learning_assistant_config.yml" (
    echo ❌ 学习助手配置文件不存在
    pause
    exit /b 1
)

REM 检查API密钥
if "%TAVILY_API_KEY%"=="" (
    echo ⚠️  警告: TAVILY_API_KEY 环境变量未设置
    echo    请设置您的Tavily API密钥:
    echo    set TAVILY_API_KEY=your_api_key_here
)

REM 启动学习助手
echo 📚 启动学习助手服务...
echo    配置文件: configs\learning_assistant_config.yml
echo    数据目录: data\
echo    前端地址: http://localhost:3000
echo    API地址: http://localhost:8001

REM 启动AIQ服务
start /B python -m aiq start fastapi --config_file configs/learning_assistant_config.yml --port 8001

REM 等待服务启动
timeout /t 3 /nobreak >nul

REM 检查服务是否启动成功
curl -s http://localhost:8001/docs >nul 2>&1
if errorlevel 1 (
    echo ❌ 服务启动失败，请检查配置和端口
    pause
    exit /b 1
) else (
    echo ✅ 学习助手服务启动成功!
    echo.
    echo 🎯 功能特性:
    echo    • 智能问答和知识搜索
    echo    • 学术论文和资源搜索
    echo    • 学习进度记录和跟踪
    echo    • 错题管理和复习提醒
    echo    • 个性化学习计划生成
    echo    • 学习效果分析和报告
    echo.
    echo 💡 使用提示:
    echo    • 访问 http://localhost:3000 开始使用
    echo    • 支持多种学习场景和学科
    echo    • 基于MCP协议的安全工具调用
    echo.
    echo 🛑 停止服务: stop_learning.bat
)

pause
