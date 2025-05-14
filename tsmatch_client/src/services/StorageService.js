/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * 
 * Description: Persistent key-value storage with support for large data chunking.
 *              Automatically falls back to segmented storage when size exceeds SQLite limits.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

class StorageService {
  /**
   * Save data with automatic chunking if needed
   */
  async saveData(key, data) {
    try {
      // Try saving as a single item first
      const jsonString = JSON.stringify(data);
      await AsyncStorage.setItem(key, jsonString);
      
      // Clean up any chunks if successful
      try {
        const chunkIndexJSON = await AsyncStorage.getItem(`${key}_index`);
        if (chunkIndexJSON) {
          const chunkKeys = JSON.parse(chunkIndexJSON);
          for (const chunkKey of chunkKeys) {
            await AsyncStorage.removeItem(`${key}_chunk_${chunkKey}`);
          }
          await AsyncStorage.removeItem(`${key}_index`);
        }
      } catch (cleanupError) {
        console.log(`Error cleaning up chunks for ${key}:`, cleanupError);
      }
      
      return true;
    } catch (error) {
      // If storage is full, use chunking approach
      if (error.message && error.message.includes("SQLITE_FULL")) {
        return this.saveDataInChunks(key, data);
      }
      
      console.error(`Error saving data for ${key}:`, error);
      throw error;
    }
  }

  /**
   * Save data in chunks when storage is full
   */
  async saveDataInChunks(key, data) {
    try {
      const jsonString = JSON.stringify(data);
      const chunkSize = 25000; // Initial chunk size
      const chunks = [];
      
      // Split data into chunks
      for (let i = 0; i < jsonString.length; i += chunkSize) {
        chunks.push(jsonString.substring(i, i + chunkSize));
      }
      
      // Clean up existing chunks
      try {
        const chunkIndexJSON = await AsyncStorage.getItem(`${key}_index`);
        if (chunkIndexJSON) {
          const oldChunkKeys = JSON.parse(chunkIndexJSON);
          for (const chunkKey of oldChunkKeys) {
            await AsyncStorage.removeItem(`${key}_chunk_${chunkKey}`);
          }
        }
      } catch (cleanupError) {
        // Ignore cleanup errors
      }
      
      // Save new chunks
      const chunkKeys = [];
      for (let i = 0; i < chunks.length; i++) {
        const chunkKey = `${i}`;
        chunkKeys.push(chunkKey);
        await AsyncStorage.setItem(`${key}_chunk_${chunkKey}`, chunks[i]);
      }
      
      // Save chunk index
      await AsyncStorage.setItem(`${key}_index`, JSON.stringify(chunkKeys));
      console.log(`Saved ${key} in ${chunks.length} chunks`);
      
      return true;
    } catch (error) {
      console.error(`Error saving chunked data for ${key}:`, error);
      throw error;
    }
  }

  /**
   * Load data with support for chunked storage
   */
  async loadData(key) {
    try {
      // First check if the data is stored in chunks
      const chunkIndexJSON = await AsyncStorage.getItem(`${key}_index`);
      
      if (chunkIndexJSON) {
        // Load from chunks
        const chunkKeys = JSON.parse(chunkIndexJSON);
        let completeData = '';
        
        for (const chunkKey of chunkKeys) {
          const chunk = await AsyncStorage.getItem(`${key}_chunk_${chunkKey}`);
          if (chunk) {
            completeData += chunk;
          }
        }
        
        if (completeData) {
          return JSON.parse(completeData);
        }
        return null;
      }
      
      // Try loading as a single item
      const jsonData = await AsyncStorage.getItem(key);
      return jsonData ? JSON.parse(jsonData) : null;
    } catch (error) {
      console.error(`Error loading data for ${key}:`, error);
      return null;
    }
  }

  /**
   * Clear all data for a specific key
   */
  async clearData(key) {
    try {
      // Remove the main data
      await AsyncStorage.removeItem(key);
      
      // Check and remove any chunks
      const chunkIndexJSON = await AsyncStorage.getItem(`${key}_index`);
      if (chunkIndexJSON) {
        const chunkKeys = JSON.parse(chunkIndexJSON);
        for (const chunkKey of chunkKeys) {
          await AsyncStorage.removeItem(`${key}_chunk_${chunkKey}`);
        }
        await AsyncStorage.removeItem(`${key}_index`);
      }
      
      return true;
    } catch (error) {
      console.error(`Error clearing data for ${key}:`, error);
      return false;
    }
  }
}

export default new StorageService();
