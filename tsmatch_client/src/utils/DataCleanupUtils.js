/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Utility functions for cleaning up graph-related data from local storage.
 * Includes full purge of observation/graph data and orphaned chunk detection.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Clears all graph-related data from AsyncStorage
 */
export const clearAllGraphData = async () => {
  try {
    // Get all keys from AsyncStorage
    const keys = await AsyncStorage.getAllKeys();
    
    // Filter keys related to observations, graphs, and spikes
    const keysToDelete = keys.filter(key => 
      key.startsWith('observation_') ||
      key.startsWith('graph_') ||
      key.startsWith('spikes_')
    );
    
    if (keysToDelete.length > 0) {
      // Remove all relevant keys
      await AsyncStorage.multiRemove(keysToDelete);
      console.log(`Cleared ${keysToDelete.length} data entries`);
    }
    
    return true;
  } catch (error) {
    console.error("Error clearing graph data:", error);
    throw error;
  }
};

/**
 * Removes outdated or orphaned chunks from storage
 */
export const cleanupOrphanedChunks = async () => {
  try {
    // Get all keys
    const keys = await AsyncStorage.getAllKeys();
    
    // Find chunk index keys
    const indexKeys = keys.filter(k => k.endsWith('_index'));
    
    // Find all chunk keys
    const chunkKeys = keys.filter(k => k.includes('_chunk_'));
    
    // For each chunk, check if its index exists
    let orphanedCount = 0;
    for (const chunkKey of chunkKeys) {
      // Extract base key (everything before _chunk_)
      const baseKey = chunkKey.split('_chunk_')[0];
      const indexKey = `${baseKey}_index`;
      
      // Check if index exists
      if (!indexKeys.includes(indexKey)) {
        // This is an orphaned chunk with no index
        await AsyncStorage.removeItem(chunkKey);
        orphanedCount++;
      }
    }
    
    console.log(`Cleaned up ${orphanedCount} orphaned chunks`);
    return orphanedCount;
  } catch (error) {
    console.error("Error cleaning up orphaned chunks:", error);
    return 0;
  }
};
