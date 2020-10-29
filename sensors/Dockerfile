FROM alpine:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN apk update && \
  apk add --no-cache --update nodejs npm python3 make

# create installation directory
WORKDIR /opt

# copy sensor files
COPY temperature ./temperature-sensor
COPY co2 ./co2-sensor
COPY sound ./sound-sensor

# build and run temperature sensor
RUN cd temperature-sensor && \
    npm install && \
    npm run build && \
    npm start

# build and run co2 sensor
RUN cd ../co2-sensor && \
    npm install && \
    npm run build && \
    npm start

# build and run co2 sensor
RUN cd ../sound-sensor && \
    npm install && \
    npm run build && \
    npm start

# keep the container running in the background
RUN sleep infinity