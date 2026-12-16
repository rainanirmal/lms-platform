import mongoose from "mongoose";

const MAX_RETRIES = 3;
const RETRY_INTERVAL = 5000; // 5 seconds

class DatabaseConnection {
  constructor() {
    this.isConnected = false;
    this.retryCount = 0;

    mongoose.set("strictQuery", true); // Enable strict mode for queries

    mongoose.connection.on("connected", () => {
      this.isConnected = true;
      console.log("MongoDB connected successfully");
    });

    mongoose.connection.on("error", (err) => {
      this.isConnected = false;
      console.error("MongoDB connection error:", err);
    });

    mongoose.connection.on("disconnected", async () => {
      this.isConnected = false;
      console.warn("MongoDB disconnected");
      await this.handleDisconnection();
    });

    process.on("SIGNTERM", this.handleAppTermination.bind(this));
  }

  async connect() {
    try {
      if (!process.env.MONGO_URI) {
        throw new Error(
          "MONGO_URI is not defined in the environment variables",
        );
      }

      const connectionOptions = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 10, // Adjust the pool size as needed
        serverSelectionTimeoutMS: 5000, // 5 seconds timeout for server selection
        socketTimeoutMS: 45000, // 45 seconds socket timeout
        family: 4, // Use IPv4
      };

      if (process.env.NODE_ENV === "production") {
        mongoose.set("debug", true);
      }

      await mongoose.connect(process.env.MONGO_URI, connectionOptions);
      this.retryCount = 0; // Reset retry count on successful connection
    } catch (error) {
        console.error("Error connecting to MongoDB:", error);
        await this.handleConnectionError(error);
    }
  }

  async handleConnectionError(err) {
    if (this.retryCount < MAX_RETRIES) {
      this.retryCount++;
      console.log(
        `Retrying MongoDB connection (${this.retryCount}/${MAX_RETRIES})...`,
      );
      await new Promise((resolve) =>
        setTimeout(() => {
          resolve;
        }, RETRY_INTERVAL),
      );
      return this.connect();
    }
    else {
        console.error("Max retries reached. Could not connect to MongoDB.");
        process.exit(1); // Exit the process if max retries reached
    }
  }

  async handleDisconnection() {
    if(!this.isConnected) {
        console.log("MongoDB is disconnected. Attempting to reconnect...");
        await this.connect();
    }
  }

  async handleAppTermination() {
    try {
        await mongoose.connection.close();
        console.log("MongoDB connection closed due to app termination");
        process.exit(0);
    } catch (error) {
        console.error("Error closing MongoDB connection:", error);
        process.exit(1);
    }
  }

  getConnectionStatus() {
    return {
        isConnected: this.isConnected,
        readyState: mongoose.connection.readyState,
        host: mongoose.connection.host,
        name: mongoose.connection.name
    }
  }
}

// create a singleton instance of DatabaseConnection
const dbConnection = new DatabaseConnection();

export default dbConnection.connect.bind(dbConnection);
export const getDBStatus = dbConnection.getConnectionStatus.bind(dbConnection);