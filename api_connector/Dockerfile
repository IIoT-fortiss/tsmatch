FROM node:16-alpine3.14

# Create app directory
WORKDIR /opt/openapi

# Install app dependencies
COPY package.json /opt/openapi

RUN npm install

# Bundle app source
COPY . /opt/openapi

# Port to the outside
EXPOSE 3003
EXPOSE 3004

# Execute when node docker image is launched
CMD node index.js
