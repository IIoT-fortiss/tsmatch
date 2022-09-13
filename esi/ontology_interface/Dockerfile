FROM python:3

WORKDIR /code

RUN apt-get update && apt-get install -y default-jdk

COPY requirements.txt /code/

RUN pip install -r requirements.txt

COPY . /code/

EXPOSE 8080

CMD python3 manage.py runserver 0.0.0.0:8080
