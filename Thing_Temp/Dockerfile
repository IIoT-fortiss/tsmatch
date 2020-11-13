FROM alpine:3.10

WORKDIR /opt/thing

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache python make g++ nodejs npm

# copy sensor files
COPY . .

# install dependencies, build and run the application
RUN npm install && \
    npm run build

CMD npm start
