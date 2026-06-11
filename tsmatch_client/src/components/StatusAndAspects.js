/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Presentational component showing active service request aspects.
 */

import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import COLORS from '../theme/colors';
import { RequestItem } from './ServiceComponents';
import { useSelector } from 'react-redux';
import { selectResponseList } from '../store/selectors/index';

export default function StatusAndAspects({
  requestList,
  brokerState,
  observationList,
  messages,
  onDeleteAspect,
  onManualRefresh,
  styles,
}) {
  const responseList = useSelector(selectResponseList);

  const getMonitoredAspects = () => {
    const aspects = [];
    for (const response of responseList) {
      if (response && response.grouping) {
        const exists = aspects.some(a =>
          a && a.grouping &&
          JSON.stringify(Object.keys(a.grouping).sort()) ===
          JSON.stringify(Object.keys(response.grouping).sort())
        );
        if (!exists) { aspects.push(response); }
      }
    }
    if (aspects.length === 0 && (observationList || []).length > 0) {
      const groups = {};
      for (const obs of (observationList || [])) {
        if (obs && obs.requestId) {
          if (!groups[obs.requestId]) { groups[obs.requestId] = []; }
          groups[obs.requestId].push(obs);
        }
      }
      for (const requestId of Object.keys(groups)) {
        aspects.push({
          grouping: {
            [requestId]: { aggregation1: { sensor_list: [] } },
          },
        });
      }
    }
    return aspects;
  };

  const getAspectText = (requestId) => {
    const request = (requestList || []).find(r => r.uuid === requestId);
    if (request && request.featureOfInterest && request.location && request.threshold) {
      const template = messages?.monitoredAspectListItem || '$ $ $ $';
      const text = template
        .replace('$', () => request.featureOfInterest)
        .replace('$', () => request.location)
        .replace('$', () => request.threshold)
        .replace('$', () => request.unitOfMeasurement || 'unit');
      return { item: text, isExternal: request.isExternal };
    }
    if (request) {
      return {
        item: `${request.featureOfInterest || 'Unknown'} (${requestId.substring(0, 8)}...)`,
        isExternal: request.isExternal,
      };
    }
    return { item: `Request ${requestId.substring(0, 8)}...`, isExternal: false };
  };

  const monitoredAspects = getMonitoredAspects();

  const activeObservationRequests = new Set(
    (observationList || []).filter(o => o && o.requestId).map(o => o.requestId)
  );

  // Request IDs already shown via engine responses
  const responseMatchedIds = new Set(
    monitoredAspects.flatMap(r => r && r.grouping ? Object.keys(r.grouping) : [])
  );

  // Observation-only requests (no engine response yet)
  const observationOnlyIds = Array.from(activeObservationRequests).filter(
    id => !responseMatchedIds.has(id)
  );

  // Requests submitted but with neither a response nor observations yet
  const pendingRequests = (requestList || []).filter(
    r => r && !r.deleted && !responseMatchedIds.has(r.uuid) && !activeObservationRequests.has(r.uuid)
  );

  const totalRequests =
    monitoredAspects.reduce((t, r) => t + (r && r.grouping ? Object.keys(r.grouping).length : 0), 0) +
    observationOnlyIds.length +
    pendingRequests.length;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Icon name="eye-outline" size={22} color={COLORS.blue} />
        <Text style={styles.cardTitle}>Active Service Requests</Text>
        {totalRequests > 0 && (
          <View style={styles.requestBadge}>
            <Text style={styles.requestBadgeText}>{totalRequests}</Text>
          </View>
        )}
        <TouchableOpacity style={styles.refreshButton} onPress={onManualRefresh}>
          <Icon name="refresh" size={20} color={COLORS.blue} />
        </TouchableOpacity>
      </View>

      {totalRequests > 0 ? (
        <View style={styles.aspectsList}>
          {monitoredAspects.flatMap(response =>
            Object.keys(response.grouping).map(requestId => {
              const { item, isExternal } = getAspectText(requestId);
              return (
                <RequestItem
                  key={requestId}
                  text={item}
                  isExternal={isExternal}
                  onDelete={() => onDeleteAspect(requestId)}
                />
              );
            })
          )}
          {observationOnlyIds.map((requestId, index) => {
            const request = (requestList || []).find(r => r.uuid === requestId);
            const displayText = request
              ? `${request.featureOfInterest || 'Unknown'} (${requestId.substring(0, 8)}...)`
              : `Request: ${requestId.substring(0, 8)}...`;
            return (
              <RequestItem
                key={`obs-${index}`}
                text={displayText}
                isExternal={false}
                onDelete={() => onDeleteAspect(requestId)}
              />
            );
          })}
          {pendingRequests.map(request => (
            <RequestItem
              key={`pending-${request.uuid}`}
              text={`${request.featureOfInterest || 'Unknown'} — ${request.location || ''} (pending)`}
              isExternal={request.isExternal || false}
              onDelete={() => onDeleteAspect(request.uuid)}
            />
          ))}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyStateIconWrapper}>
            <Icon name="eye-off-outline" size={38} color={COLORS.blue + '80'} />
          </View>
          <Text style={styles.emptyStateTitle}>No Active Requests</Text>
          <Text style={styles.emptyStateDescription}>
            Service requests you submit will appear here
          </Text>
          <TouchableOpacity
            style={styles.emptyStateButton}
            onPress={onManualRefresh}
            activeOpacity={0.7}
          >
            <Icon name="refresh" size={16} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.emptyStateButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
