class RegisterUserDTO {
  constructor(body) {
    this.full_name = body.full_name;
    this.email = body.email;
    this.phone = body.phone;
    this.password = body.password;
    this.role_id = body.role_id;
    this.property_id = body.property_id || null;
    this.request_reason = body.request_reason || null;
  }
}

module.exports = RegisterUserDTO;
