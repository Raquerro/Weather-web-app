FROM python:3.11-slim
WORKDIR /app
RUN mkdir -p /app/logs
COPY requirements.txt .
RUN apt-get update && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir --upgrade setuptools==84.2.1
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]