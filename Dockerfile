# 1. Base Image: Use the same Node.js version as the frontend for consistency.
FROM node:20-alpine

# 2. Set Working Directory
WORKDIR /app

# 3. Copy only the package files first to leverage Docker's caching.
COPY package*.json ./

# 4. Install Production Dependencies: Use 'npm ci' for faster, more reliable builds 
#    and '--omit=dev' to skip unnecessary development packages.
RUN npm ci --omit=dev

# 5. Copy the rest of the application code.
COPY . .

# 6. Expose the application port.
EXPOSE 5000

# 7. Start the application.
CMD ["npm", "start"]