FROM alpine:3.10

WORKDIR /opt

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache python make g++ nodejs npm

# copy sensor files
COPY . ./thing

# install dependencies, build and run the application
RUN cd ./thing && \
    npm install && \
    npm run build && \
    npm start
