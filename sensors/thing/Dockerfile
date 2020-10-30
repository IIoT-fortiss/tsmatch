FROM frolvlad/alpine-gcc:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN apk update && \
  apk add --no-cache --update sudo nodejs npm python3 make g++

# create installation directory
WORKDIR /opt

# copy sensor files
COPY . ./thing

# install dependencies, build and run the application
RUN cd ./thing && \
    npm install && \
    npm run build && \
    npm start
