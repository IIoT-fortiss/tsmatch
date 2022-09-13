FROM node:16-alpine3.14

# Create app directory
WORKDIR /opt/openapi

# Bundle app source
COPY . /opt/openapi

# Setup tsmatch connector package
RUN cd package/tsmatch_connector && npm install && npm run build && cd ../..

# install dependencies
RUN npm install

# Port to the outside
EXPOSE 3003
EXPOSE 3004

# Execute when node docker image is launched
CMD node index.js
