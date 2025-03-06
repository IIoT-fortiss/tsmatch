# Base image
FROM python:3

# Set working directory
WORKDIR /code

# Install system dependencies
RUN apt-get update && apt-get install -y default-jdk 


# Copy and install Python dependencies
COPY requirements.txt /code/
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . /code/

# Expose application port
EXPOSE 8080

# Command to run migrations and start the server
CMD python3 manage.py runserver 0.0.0.0:8080

