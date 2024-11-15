// excel导入记录主表数据
common.import_head = function ($, import_type,file_code, file_name) {
    var importNew = common.hashMap();//导入记录主表map
    importNew.import_type = import_type;
    importNew.file_name = file_name;
    importNew.file_code = file_code;
    $.queryService.insert("in_import", importNew);// 插入导入记录主表数据
    return importNew;
}

// excel导入记录明细表数据
common.import_line = function ($, import_id, excel_row, bill_no, lineErrorMsg) {
    var importLineNew = common.hashMap();//导入记录明细map
    importLineNew.import_id = import_id;
    importLineNew.excel_row = excel_row;
    importLineNew.bill_no = bill_no;
    if (!lineErrorMsg || lineErrorMsg == "") {
        importLineNew.import_status = "SUCCESS";
    }
    else {
        importLineNew.import_status = "FAIL";
    }
    importLineNew.message = lineErrorMsg;
    return importLineNew;
}
