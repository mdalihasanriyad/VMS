import axios from 'axios';
const api = axios.create({ baseURL: '/api', timeout: 15000 });
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && !/^\/auth\/(login|me)/.test(error.config.url)) window.location.assign('/login');
  return Promise.reject(error);
});
export default api;
