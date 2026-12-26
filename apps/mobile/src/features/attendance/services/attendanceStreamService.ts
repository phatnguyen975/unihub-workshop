import type {
  AttendanceUpdatedEvent,
  MonitoringConnectionState,
} from "../model/attendanceMonitoringTypes";

export interface AttendanceStreamHandlers {
  readonly onAttendanceUpdated: (event: AttendanceUpdatedEvent) => void;
  readonly onConnectionStateChange: (state: MonitoringConnectionState) => void;
  readonly onUnauthorized?: () => void;
}

export interface AttendanceStreamService {
  subscribe(handlers: AttendanceStreamHandlers): () => void;
}
