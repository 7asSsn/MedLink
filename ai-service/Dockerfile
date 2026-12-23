FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0
COPY app.py bootstrap.py train.py release.py evaluation.json ./
COPY artifacts/random-forest.joblib artifacts/metrics.json ./artifacts/
RUN python -c 'from release import create_app; create_app()'
USER 65532:65532
CMD exec gunicorn --bind "0.0.0.0:${PORT:-8080}" --workers 1 --threads 4 --timeout 30 'release:create_app()'
