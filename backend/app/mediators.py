from .civic_models import Mediator

MEDIATORS: tuple[Mediator, ...] = (
    Mediator(
        id="relais-bms",
        name="Relais fictif Ben M’Sik",
        organization="Association fictive de démonstration",
        languages=["fr", "ar", "darija"],
        zone="Ben M’Sik",
        availability="Lun–ven, 10h–16h (déclaré, fictif)",
        skills=["démarches administratives", "lecture de courriers"],
    ),
    Mediator(
        id="relais-hay",
        name="Relais fictif Hay Mohammadi",
        organization="Maison de quartier fictive",
        languages=["fr", "ar", "darija"],
        zone="Hay Mohammadi",
        availability="Mar–sam, 9h–15h (déclaré, fictif)",
        skills=["droits sociaux", "orientation numérique"],
    ),
    Mediator(
        id="relais-sidi",
        name="Relais fictif Sidi Moumen",
        organization="Collectif fictif de médiation",
        languages=["ar", "darija"],
        zone="Sidi Moumen",
        availability="Mer–dim, 14h–18h (déclaré, fictif)",
        skills=["orientation administrative", "aide à la lecture"],
    ),
)

MEDIATORS_BY_ID = {mediator.id: mediator for mediator in MEDIATORS}
