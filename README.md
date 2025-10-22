## Features

- **User Authentication**
  - Secure signup and login using email and password.
  - Passwords are hashed using `bcryptjs`.
  - JWT-based authentication for secure access.

- **Panic Alert**
  - Sends SMS alerts to predefined contacts using Twilio.
  - Includes Google Maps location link.

- **Frontend**
  - Responsive login and signup forms.
  - Simple interface for triggering panic alerts.

- **Backend**
  - Built with **Node.js** and **Express**.
  - MySQL database for storing user credentials securely.

---

## Technologies Used

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **Security:** bcryptjs for hashing, JWT for authentication
- **SMS Service:** Twilio API
- **Environment Variables:** Managed via `.env` (hidden for security)
