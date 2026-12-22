import { createContext, useContext } from 'react';
import * as api from '../../services/api';

/*
 * Origem dos dados do portal do estudante. A consulta de estudante usa exactamente as mesmas
 * páginas com a origem de consulta: funcionalidade nova no portal aparece logo nas duas.
 * Uma leitura nova entra nas duas origens abaixo (e em LookupController no servidor).
 */
export const portalSource = {
  overview: api.getPortalOverview,
  profile: api.getPortalProfile,
  documents: api.getPortalDocuments,
  payments: api.getPortalPayments,
  academics: api.getPortalAcademics,
  attendance: api.getPortalAttendance,
  requests: api.getPortalRequests,
  requestTypes: api.getPortalRequestTypes,
  services: api.getPortalServices,
  enrollments: api.getPortalEnrollments,
  courseProgress: api.getPortalCourseProgress,
  achievements: api.getPortalAchievements,
  notifications: api.getPortalNotifications,
  course: api.getPortalCourse,
  module: api.getPortalModule,
  onlineClasses: api.getPortalOnlineClasses,
  attachmentUrl: api.getPortalRequestAttachmentUrl,
};

export const lookupSource = (code) => ({
  overview: () => api.getLookupOverview(code),
  profile: () => api.getLookupProfile(code),
  documents: () => api.getLookupDocuments(code),
  payments: () => api.getLookupPayments(code),
  academics: () => api.getLookupAcademics(code),
  attendance: () => api.getLookupAttendance(code),
  requests: () => api.getLookupRequests(code),
  requestTypes: () => Promise.resolve([]),
  services: () => api.getLookupServices(code),
  enrollments: () => api.getLookupEnrollments(code),
  courseProgress: () => api.getLookupCourseProgress(code),
  achievements: () => api.getLookupAchievements(code),
  notifications: () => api.getLookupNotifications(code),
  course: (courseId) => api.getLookupCourse(code, courseId),
  module: (id) => api.getLookupModule(code, id),
  onlineClasses: (courseId) => api.getLookupOnlineClasses(code, courseId),
  attachmentUrl: (id) => api.getLookupRequestAttachmentUrl(code, id),
});

export const PortalContext = createContext({ source: portalSource, readOnly: false });

export const usePortal = () => useContext(PortalContext);
