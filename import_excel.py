#!/usr/bin/env python3
"""카공맵 현장조사 Excel 파일을 웹용 data.json으로 변환합니다."""

import argparse
import json
from datetime import date, datetime
from pathlib import Path

from openpyxl import load_workbook


REQUIRED_SHEETS = {"카페_기본정보", "현장조사", "사진목록"}


def text(value):
    return "" if value is None else str(value).strip()


def yes(value):
    return text(value).upper() == "Y"


def iso_date(value):
    if isinstance(value, (date, datetime)):
        return value.strftime("%Y-%m-%d")
    return text(value)


def number(value, default=None):
    if value in (None, ""):
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def rows(sheet):
    headers = [text(cell.value).replace("*", "") for cell in sheet[1]]
    for values in sheet.iter_rows(min_row=2, values_only=True):
        item = dict(zip(headers, values))
        if not any(value not in (None, "") for value in values):
            continue
        if any("예시 행은 삭제" in text(value) for value in values):
            continue
        yield item


def latest_surveys(sheet):
    result = {}
    for survey in rows(sheet):
        cafe_id = text(survey.get("카페_ID"))
        if not cafe_id:
            continue
        current = result.get(cafe_id)
        survey_date = iso_date(survey.get("방문일"))
        if current is None or survey_date >= iso_date(current.get("방문일")):
            result[cafe_id] = survey
    return result


def photo_map(sheet):
    result = {}
    for photo in rows(sheet):
        if not yes(photo.get("공개가능")):
            continue
        cafe_id = text(photo.get("카페_ID"))
        filename = text(photo.get("파일명"))
        if cafe_id and filename:
            result.setdefault(cafe_id, []).append({
                "url": filename,
                "type": text(photo.get("사진종류")),
                "description": text(photo.get("사진설명")),
                "is_primary": yes(photo.get("대표사진")),
            })
    return result


def convert(input_path, output_path):
    workbook = load_workbook(input_path, data_only=True)
    missing = REQUIRED_SHEETS - set(workbook.sheetnames)
    if missing:
        raise ValueError(f"필수 시트가 없습니다: {', '.join(sorted(missing))}")

    surveys = latest_surveys(workbook["현장조사"])
    photos = photo_map(workbook["사진목록"])
    cafes = []

    for base in rows(workbook["카페_기본정보"]):
        cafe_id = text(base.get("카페_ID"))
        name = text(base.get("상호명"))
        lat = number(base.get("위도"))
        lng = number(base.get("경도"))
        if not all((cafe_id, name)) or lat is None or lng is None:
            continue

        survey = surveys.get(cafe_id, {})
        cafe_photos = photos.get(cafe_id, [])
        primary = next((p["url"] for p in cafe_photos if p["is_primary"]), text(base.get("대표사진_파일명")))
        outlet_level = text(survey.get("콘센트수준"))
        four_seats = number(survey.get("4인석수"), 0) or 0
        description = text(survey.get("좌석팁")) or text(survey.get("조사메모")) or "아직 상세 조사 정보가 없습니다."

        cafes.append({
            "id": cafe_id,
            "name": name if not text(base.get("지점명")) else f"{name} {text(base.get('지점명'))}",
            "address": text(base.get("도로명주소")),
            "lat": lat,
            "lng": lng,
            "has_outlet": outlet_level not in ("", "없음"),
            "outlet_level": outlet_level or "미확인",
            "four_seat_available": four_seats > 0,
            "comfortable_stay": yes(survey.get("장시간작업적합")),
            "vibe_score": number(survey.get("눈치지수_1~5"), 0) or 0,
            "wifi": yes(survey.get("와이파이_여부", survey.get("와이파이"))),
            "restroom": text(survey.get("화장실_위치", survey.get("화장실"))) or "미확인",
            "opening_hours": text(base.get("영업시간")),
            "closed_day": text(base.get("휴무일")),
            "description": description,
            "thumbnail": primary,
            "photos": cafe_photos,
            "place_url": text(base.get("카카오맵_URL")),
            "verified_at": iso_date(survey.get("방문일")) or iso_date(base.get("최종확인일")),
        })

    output_path.write_text(json.dumps(cafes, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(cafes)


def main():
    parser = argparse.ArgumentParser(description="카공맵 Excel → data.json 변환")
    parser.add_argument("excel", nargs="?", default="카공맵_카페현장조사_템플릿.xlsx")
    parser.add_argument("--output", default="data.json")
    args = parser.parse_args()
    count = convert(Path(args.excel), Path(args.output))
    print(f"완료: 카페 {count}곳을 {args.output}에 반영했습니다.")


if __name__ == "__main__":
    main()
