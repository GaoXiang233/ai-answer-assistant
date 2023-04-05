#!/bin/bash
# 学习助手依赖安装脚本

echo "📦 安装学习助手依赖包..."

# 检查uv是否安装
if ! command -v uv &> /dev/null; then
    echo "❌ uv 未安装，请先安装uv: https://docs.astral.sh/uv/getting-started/installation/"
    exit 1
fi

# 安装学习助手相关依赖
echo "安装MCP相关依赖..."
uv pip install mcp-server-stdio

echo "安装向量数据库依赖..."
uv pip install chromadb

echo "安装文档处理依赖..."
uv pip install unstructured
uv pip install python-magic
uv pip install pdf2image
uv pip install pytesseract

echo "安装学术搜索依赖..."
uv pip install arxiv
uv pip install scholarly

echo "安装数据处理依赖..."
uv pip install pandas
uv pip install numpy

echo "安装其他工具依赖..."
uv pip install python-dateutil
uv pip install pytz

echo "✅ 学习助手依赖安装完成!"
echo ""
echo "📋 已安装的依赖包:"
echo "   • mcp-server-stdio: MCP服务器支持"
echo "   • chromadb: 向量数据库"
echo "   • unstructured: 文档解析"
echo "   • arxiv: 学术论文搜索"
echo "   • scholarly: Google Scholar搜索"
echo "   • pandas: 数据处理"
echo "   • numpy: 数值计算"
echo ""
echo "🚀 现在可以运行学习助手了:"
echo "   Linux/macOS: ./start_learning.sh"
echo "   Windows: start_learning.bat"
