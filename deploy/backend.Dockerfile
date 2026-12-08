FROM python:3.14-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
COPY requirements.txt /app/requirements.txt
COPY deploy/requirements.txt /app/requirements-deploy.txt
RUN pip install --no-cache-dir -r requirements.txt -r requirements-deploy.txt \
    && groupadd --gid 10001 fisio \
    && useradd --uid 10001 --gid 10001 --no-create-home fisio
COPY . /app/
RUN mkdir -p /app/staticfiles /app/local-mail && chown 10001:10001 /app/staticfiles /app/local-mail && chmod 700 /app/local-mail
USER 10001:10001
EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py collectstatic --noinput && exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2 --timeout 60"]
