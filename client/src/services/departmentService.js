import { departmentsApi } from './api';

export const departmentService = {
  listDepartments: () => departmentsApi.list().then((data) => data.departments || []),
  getDepartment: (id) => departmentsApi.get(id).then((data) => data.department),
  createDepartment: (payload) => departmentsApi.create(payload),
  updateDepartment: (id, payload) => departmentsApi.update(id, payload),
  deleteDepartment: (id) => departmentsApi.remove(id),
};

export default departmentService;
