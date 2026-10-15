FROM python:3.12

WORKDIR /code

COPY requirements.txt /code/

RUN pip install -r requirements.txt

COPY . /code/

ENV PYTHONPATH=/code/src
CMD ["python3", "src/main.py"]
