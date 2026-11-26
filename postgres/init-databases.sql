-- Create separate database for Apache Airflow metadata alongside main datapulse DB
CREATE DATABASE airflow;
GRANT ALL PRIVILEGES ON DATABASE airflow TO datapulse;
