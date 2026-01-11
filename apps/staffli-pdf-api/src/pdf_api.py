import os
import shutil

import modal
from fastapi import FastAPI, File, UploadFile, Form
from fastapi.responses import FileResponse

from pdf_service import generate_cover_pdf, convert_to_pdfx4_rgb

image = (
    modal.Image.debian_slim(python_version="3.10")
    .apt_install("ghostscript")
    .pip_install("fastapi[standard]", "ghostscript==0.7", "reportlab==4.3.1", "python-multipart==0.0.20")
    .add_local_python_source("pdf_service")
)
app = modal.App("pdf-api")
fastapi_app = FastAPI()

@fastapi_app.get("/")
async def root():
    """
    Root endpoint for health check or testing.

    Returns:
        dict: A simple JSON message to confirm the API is reachable.
    """
    return {"message": "Hello World"}

@fastapi_app.post("/")
def cover_pdf(
    front_cover_image: UploadFile = File(...),
    back_cover_image: UploadFile = File(...),
    recipient_name: str = Form(...)
):
    """
    Generates a personalized PDF cover using uploaded front and back images, 
    and the recipient's name.

    Args:
        front_cover_image (UploadFile): The image file for the front cover.
        back_cover_image (UploadFile): The image file for the back cover.
        recipient_name (str): The name to be printed on the cover.

    Returns:
        FileResponse: A generated PDF file with the personalized cover.
    """
    print(os.listdir("/assets"))

    assets_directory = "/assets"

    # Save uploaded images to assets directory
    front_cover_path = f"{assets_directory}/front_cover.png"
    back_cover_path = f"{assets_directory}/back_cover.png"

    with open(front_cover_path, "wb") as f:
        shutil.copyfileobj(front_cover_image.file, f)

    with open(back_cover_path, "wb") as f:
        shutil.copyfileobj(back_cover_image.file, f)

    # Create PDF
    generated_pdf_name = f"temp_cover.pdf"
    generate_cover_pdf(
        front_cover_path=front_cover_path,
        back_cover_path=back_cover_path,
        font_path=f"{assets_directory}/Chalkboard.ttc",
        text_bg_path=f"{assets_directory}/cover-text-background.png",
        logo_path=f"{assets_directory}/staffli-logo-text.png",
        recipient_name=recipient_name,
        output_pdf=generated_pdf_name
    )

    converted_pdf_name = f"cover.pdf"
    convert_to_pdfx4_rgb(
        input_pdf=generated_pdf_name,
        output_pdf=converted_pdf_name,
        icc_profile=f"{assets_directory}/AdobeRGB1998.icc"
    )

    return FileResponse(
        path=converted_pdf_name,
        media_type="application/pdf",
        filename="cover.pdf"
    )


@app.function(image=image, volumes={"/assets": modal.Volume.from_name("pdf-api")})
@modal.asgi_app()
def pdf_api():
    return fastapi_app
