import { api } from './client.js';

export const tasksApi = {
  list: (params) => api.get('/comments/tasks', { params }).then((r) => r.data),
  // nextFollowUp { dueDate, body }: needed when closing the last follow-up of an open lead.
  resolve: (id, nextFollowUp) => api.patch(`/comments/${id}`, { isResolved: true, nextFollowUp }).then((r) => r.data.data),
};
