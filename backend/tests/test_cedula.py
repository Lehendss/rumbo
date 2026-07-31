import pytest

from app.services.cedula import is_valid_cedula


@pytest.mark.parametrize("cedula", ["0103456786", "0908765431", "0301122339", "1712345675"])
def test_valid_cedulas(cedula):
    assert is_valid_cedula(cedula)


@pytest.mark.parametrize(
    ("cedula", "reason"),
    [
        ("0103456787", "dígito verificador incorrecto"),
        ("010345678", "nueve dígitos"),
        ("01034567860", "once dígitos"),
        ("01034A6786", "letras"),
        ("2503456786", "provincia 25 no existe"),
        ("0003456786", "provincia 00 no existe"),
        ("0163456786", "tercer dígito mayor que 5"),
    ],
)
def test_invalid_cedulas(cedula, reason):
    assert not is_valid_cedula(cedula), reason


def test_province_30_is_valid_for_ecuadorians_abroad():
    from app.services.cedula import check_digit

    assert is_valid_cedula("301234567" + str(check_digit("301234567")))
