import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })

export class PostProvider {

    server: string =
        'https://appresensimiranda.si2023.site/api/';

    constructor(public http: HttpClient) { }

    postData(body: any, file: string) {
        return this.http.post(
            this.server + file,
            JSON.stringify(body)
        );

    }
}