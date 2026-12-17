FROM python:3.11-slim
WORKDIR /app
RUN mkdir -p /app/logs
COPY requirements.txt .
# Aktualizacja pakietów systemowych Debiana
RUN apt-get update && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*

# Instalacja zależności aplikacji
RUN pip install --no-cache-dir -r requirements.txt

# Aktualizacja setuptools i jego zależności vendored
RUN pip install --no-cache-dir --upgrade setuptools==84.2.1
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8002"]