// This fixture is public. Never replace it with a database export.
export function snapshot(today, admin) {
  const departments = ["Engineering","Design","Operations","Growth"].map((name,i)=>({
    id:i+1, name, location:i%2 ? "Remote" : "Orbit HQ"
  }))
  const names = ["Nova Pixel","Indigo Kite","Clover Byte","Atlas Comet","Coral Quill","Azure Finch",
    "Maple Circuit","Luna Slate","Ember Cloud","Moss Beacon","Opal Drift","Cedar Echo"]
  const employees = names.map((name,i)=>({
    id:i+1, name, email:"demo"+(i+1)+"@example.invalid",
    department_id:i%4+1, title:["Developer","Product designer","Coordinator","Strategist"][i%4],
    status:i===3 ? "On leave" : "Active"
  })).reverse()
  const attendance = employees.map(({id})=>({
    id, employee_id:id, work_date:today, status:id===4 ? "Leave" : id===7 ? "Absent" : "Present"
  }))
  const payroll = admin ? employees.map(({id})=>({
    id, employee_id:id, pay_month:today.slice(0,7), amount_cents:320000+(id-1)*13500,
    status:id%3===1 ? "Pending" : "Paid"
  })) : []
  return {departments,employees,attendance,payroll}
}
