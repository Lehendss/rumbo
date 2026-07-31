"""Validación de la cédula de identidad ecuatoriana (persona natural).

10 dígitos: los dos primeros son la provincia (01 a 24, o 30 para quienes se
inscribieron en el exterior), el tercero es menor que 6 y el último es un
dígito verificador calculado con el módulo 10.
"""

COEFFICIENTS = (2, 1, 2, 1, 2, 1, 2, 1, 2)


def check_digit(first_nine: str) -> int:
    total = 0
    for digit, coefficient in zip(first_nine, COEFFICIENTS, strict=True):
        product = int(digit) * coefficient
        total += product - 9 if product > 9 else product
    return (10 - total % 10) % 10


def is_valid_cedula(cedula: str) -> bool:
    if len(cedula) != 10 or not cedula.isdigit():
        return False
    province = int(cedula[:2])
    if not (1 <= province <= 24 or province == 30):
        return False
    if int(cedula[2]) >= 6:
        return False
    return check_digit(cedula[:9]) == int(cedula[9])
