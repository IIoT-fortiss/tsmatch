FROM postgres:latest

RUN localedef -i en_US -c -f UTF-8 -A /usr/share/locale/locale.alias en_US.UTF-8
ENV LANG en_US.utf8

# change local date time to Europe/Berlin
RUN apt-get install tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

EXPOSE 5432

COPY setup_db.sql /docker-entrypoint-initdb.d/

