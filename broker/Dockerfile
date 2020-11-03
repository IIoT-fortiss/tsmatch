FROM alpine:3.8

WORKDIR /opt

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache nodejs npm && \
    mkdir ./broker

# copy package json into container
COPY package.json ./broker/

COPY entrypoint.sh .
RUN chmod +x entrypoint.sh

# expose broker TCP port
EXPOSE 1883

ENTRYPOINT [ "./entrypoint.sh" ]
