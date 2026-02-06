import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-lead-list',
  templateUrl: './lead-list.component.html',
  styleUrls: ['./lead-list.component.scss']
})
export class LeadListComponent implements OnInit {
  loading = false;

  constructor() {}

  ngOnInit() {
  }
}
