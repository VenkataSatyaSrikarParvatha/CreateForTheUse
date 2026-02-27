const { all, get } = require('./db');

async function getUserById(id) {
  return get('SELECT * FROM USERS WHERE id = ?', [id]);
}

async function getUserByEmail(email) {
  return get('SELECT * FROM USERS WHERE email = ?', [email]);
}

async function getAllUsers() {
  return all('SELECT * FROM USERS', []);
}

module.exports = {
  getUserById,
  getUserByEmail,
  getAllUsers,
};

