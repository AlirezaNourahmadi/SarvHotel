"""Generate editable application ERD with manage.py shell < scripts/schema_diagram.py."""

from django.apps import apps
from pathlib import Path

lines = ["digraph Hotel {", "rankdir=LR;", "node [shape=box];"]
for model in apps.get_models():
    if model._meta.app_label in (
        "auth",
        "sessions",
        "admin",
        "contenttypes",
        "token_blacklist",
    ):
        continue
    label = model.__name__
    fields = [
        f.name + (" PK" if f.primary_key else " FK" if f.is_relation else "")
        for f in model._meta.fields
    ]
    lines.append(label + ' [label="' + r"\n".join([label] + fields) + '"];')
    for f in [*model._meta.fields, *model._meta.many_to_many]:
        if f.is_relation:
            relation = (
                "many:many"
                if f.many_to_many
                else "0..1:1"
                if f.one_to_one
                else "many:0..1"
                if f.null
                else "many:1"
            )
            lines.append(
                f'{label} -> {f.related_model.__name__} [label="{f.name} ({relation})"];'
            )
Path("docs/schema.dot").write_text("\n".join(lines + ["}"]))
