var InetAddress = Java.type("java.net.InetAddress");
//海外POD上传页面js
function logmsg(msg) {
  common.getLogger("**********pod_lotline.js**********").info(msg);
}

// pod_lot明细上传图片-打开panel
actions.obPodLotLineUploadOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
	var weight_map = common.hashMap();
	weight_map.put("eventdate",common.now());
	weight_map.put("image_group",null);

  if (rows.length <= 0) {
    // throw '请勾选回单数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_verify"))
  }
  for (var i = 0; i < rows.length; i++) {
    if (_isNullOrEmpty(rows[i].sign_qty) || rows[i].sign_qty == 0) {
      rows[i].sign_qty = rows[i].qty;
    }
  }
  //构造panel的空数组数据
  var datas = common.arrayList();
	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
   'name': 'testData',
   'value': {
		   rows: rows
	   }
  })
	response.appendData(common.arrayList({
  'rawEventName': 'testData.showDialog',
  'rawEventData': 'data'
  }))
  var map1 = {
    "name": "weightData",
    "value": weight_map
  };
  response.appendData(map1);
  response.appendCode('dataset');
}

// pod_lot明细上传图片-确认按钮
actions.podLotUpload = function($,namespace, request, response) {
  var aux = request.body.aux;
  logmsg("============aux============" + aux)
  var testData = aux.testData.rows;
  var rows = aux.rows;
  var weightData = aux.weightData;
  var eventdate = weightData.eventdate;
  var image_group = weightData.image_group;
  var upload_to_sign_time = 0;
  var user = $.userName;
  logmsg("============eventdate============" + eventdate)
  logmsg("============image_group============" + image_group)

  if (testData.length <= 0) {
    // throw '出错，请刷新后重试'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
  }
  if (_isNullOrEmpty(eventdate)) {
    // throw '请选择签收时间'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_verify"))
  }else {
    upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(eventdate).getTime()))/(1000*60*60*24)).toFixed(2);
    if (upload_to_sign_time < 0) {
      // throw '签收时间不能晚于当前时间'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
    }
  }
  if (_isNullOrEmpty(image_group)) {
    // throw '请上传图片'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_upload_verify"))
  }else {
    // 文件格式校验
    var file_list = image_group.split('|');
    for (var i = 0; i < file_list.length; i++) {
      // 增加文件名不能有=号校验
      var filename_check =  file_list[i].split('=');
      if (filename_check.length > 2) {
        // 文件名不能有=号
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
      }
      var file_check = file_list[i].split('.');
      if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
        // throw '只能上传jpg/png/pdf类型的文件'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
      }
    }
  }

  for (var i = 0; i < testData.length; i++) {
    var lot_line = testData[i];
    if (_isNullOrEmpty(lot_line.sign_qty) || lot_line.sign_qty == 0) {
      // throw '请填写签收数量'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.sign_qty_verify"))
    }
    if (_isNullOrEmpty(lot_line.image_group)) {
      lot_line.put("image_group",image_group);
    }else {
      lot_line.put("image_group",lot_line.image_group+"|"+image_group);
    }
    lot_line.put("pod_status","uploaded");
    lot_line.put("sign_date",eventdate);
    lot_line.put("pod_update",common.now());
    lot_line.put("pod_update_user",user);
    lot_line.put("upload_to_sign_time",upload_to_sign_time);
  }
  $.queryService.batchUpdate("lw_pod_lotline", testData, "image_group","pod_status","sign_qty","sign_date","pod_update","pod_update_user","upload_to_sign_time");

  response.code = 'none';
  response.message = 'Upload completed.'
}

//删除
actions.lw_pod_lotline_deletePOD = function($,namespace, request, response) {
  logmsg("===========lw_pod_lotline_deletePOD========");
  var rows = request.body.selectedRows;

  for (var i = 0; i < rows.length; i++) {
    rows[i].sign_qty = null
    rows[i].image_group = null
    rows[i].pod_update = null
    rows[i].pod_update_user = null
    rows[i].sign_date = null
    rows[i].pod_status = "unuploaded"
    rows[i].upload_to_sign_time = null
  }
  $.queryService.batchUpdate("lw_pod_lotline",rows,"pod_status","image_group","sign_qty","sign_date","pod_update","pod_update_user","upload_to_sign_time");

  response.code = 'none';
  response.message = 'success';
}

//提交
actions.lw_pod_lotline_submitPOD = function($,namespace, request, response) {
  logmsg("===========lw_pod_lotline_submitPOD========");
  var rows = request.body.selectedRows;

  for (var i = 0; i < rows.length; i++) {
    rows[i].pod_status = "submitted"
    if (rows[i].qty != rows[i].sign_qty) {
      // throw '签收数量和出库数量不一致，不能提交POD'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.sign_qty_mate_verify"))
    }
  }
  $.queryService.batchUpdate("lw_pod_lotline",rows,"pod_status");

  response.code = 'none';
  response.message = 'success';
}

//审核
actions.lw_pod_lotline_approvePOD = function($,namespace, request, response) {
  logmsg("===========lw_pod_lotline_approvePOD========");
  var rows = request.body.selectedRows;
  var user_name = $.userName;

  for (var i = 0; i < rows.length; i++) {
    rows[i].pod_status = "approved";
    rows[i].approved_user = user_name;
  }
  $.queryService.batchUpdate("lw_pod_lotline",rows,"pod_status","approved_user");

  response.code = 'none';
  response.message = 'success';
}

//退回
actions.lw_pod_lotline_RejectPOD = function($,namespace, request, response) {
  logmsg("===========lw_pod_lotline_RejectPOD========");
  var rows = request.body.selectedRows;

  for (var i = 0; i < rows.length; i++) {
    rows[i].pod_status = "returned"
  }
  $.queryService.batchUpdate("lw_pod_lotline",rows,"pod_status");

  response.code = 'none';
  response.message = 'success';
}

//承运商变更
actions.lw_pod_lotline_changeServ = function($,namespace, request, response) {
  logmsg("===========lw_pod_lotline_changeServ========");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  /*if (_isNullOrEmpty(aux.servprov_gid)) {
    // throw '请选择承运商'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.servprov_verify"))
  }*/

  for (var i = 0; i < rows.length; i++) {
    rows[i].servprov_gid = aux.servprov_gid
    rows[i].servprov = aux.servprov_xid
  }
  $.queryService.batchUpdate("lw_pod_lotline",rows,"servprov_gid","servprov");

  response.code = 'none';
  response.message = 'success';
}

//海外POD导入
actions.lw_pod_lotline_import = function($,namespace, request, response) {
  logmsg("=======lw_pod_lotline_import=======");
  var rows = request.body.selectedRows;
  var queryService = $.queryService;

  var msg = common.arrayList()
  var wrong_delivery = common.arrayList();
  if (_isNullOrEmpty(rows)) {
    // throw '系统未读取到数据，请将导入的文件和系统提供的模板保持一致，删除无用的行或列';
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.excel_upload_verify"))
  }

  logmsg("=======rows=======" + rows);
  var list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var header = rows[i].header;
    var map = common.hashMap();
    logmsg("=======header=======" + header);
    logmsg("=======header.remark=======" + header.remark);
    logmsg("=======header.zone=======" + header.zone);

    var update_map = common.hashMap();
    for(var key in header){
      if (header[key] != null && header[key] != '' && header[key] != undefined && key != '_row_data' && key != 'wms_servprov_name' && key != 'servprov_name') {
         // && key != '_row_num'
         logmsg("=========key=======" + key)

        if (key == 'wms_servprov' || key == 'WMS_SERVPROV') {
          logmsg("=========key==wms_servprov=====" + key)
          logmsg("=========key==wms_servprov=====" + header[key])
          // 校验仓储供应商是否存在
          if (_isNullOrEmpty(header[key])) {
            // throw '仓储供应商不能为空'
          }else {
            var serv_num = $.queryService.select("location").eq("location_xid",header[key]).findAll();
            if (serv_num.size() <= 0) {
              // throw '未找到仓储供应商'+header[key];
              throw (($.getProject().getMessageSourceAccessor().getMessage("response.wms_servprov_verify"))+header[key]);
            }else {
              if (_isNullOrEmpty(header.wms_servprov_name)) {
                update_map.put("wms_servprov_name",serv_num[0].location_name);
              }else {
                update_map.put("wms_servprov_name",header.location_name);
              }
            }
            update_map.put(key,header[key]);
          }
        }

        if (key == 'servprov' || key == 'SERVPROV') {
          logmsg("=========key==servprov=====" + key)
          logmsg("=========key==servprov=====" + header[key])
          // 物流供应商
          if (_isNullOrEmpty(header[key])) {
            // throw '物流供应商不能为空'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.servprov_empty_verify"))
          }else {
            var serv_num = $.queryService.select("location").eq("location_xid",header[key]).findAll();
            if (serv_num.size() <= 0) {
              // throw '未找到物流供应商'+header[key];
              throw (($.getProject().getMessageSourceAccessor().getMessage("response.servprov_mate_verify"))+header[key]);
            }else {
              // header.servprov_gid = serv_num[0].location_gid;
              update_map.put("servprov_gid",serv_num[0].servprov_gid);
              if (_isNullOrEmpty(header.servprov_name)) {
                // header.servprov_name = serv_num[0].location_name;
                update_map.put("servprov_name",serv_num[0].servprov_name);
              }else {
                update_map.put("servprov_name",header.servprov_name);
              }
            }
            update_map.put(key,header[key]);
          }
        }

        if (key == 'zone' || key == 'ZONE') {
          logmsg("=========key==zone=====" + key)
          logmsg("=========key==zone=====" + header[key])
          // 物流供应商
          if (_isNullOrEmpty(header[key])) {
            // throw '区域不能为空'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.zone_empty_verify"))
          }else {
            var zone_basemodel = $.queryService.select("basemodel").eq("query_type","WH_REGION_CONTRAST").eq("des",header[key]).findAll();
            if (zone_basemodel.size() <= 0) {
              // throw '根据区域['+ header[key] +']查询不到出库仓库，请联系IT人员维护相关基础数据'
              // throw 'Outbound warehouse related to region ['+ header[key] +'] cannot be found. Please contact IT staff to maintain the master data.'
              // throw '販売エリア['+ header[key] +']にΩよって出庫倉庫が検索できません。IT部門に連絡して関連データを入力してください'
              var args = [header[key]];
              var msg = $.getProject().getMessageSourceAccessor().getMessage("response.oversea_pod_input_msg_zonedata1", args, "默认内容");
              logmsg("=======msg=======" + msg);
              throw msg;

              throw (($.getProject().getMessageSourceAccessor().getMessage("response.zone_mate_verify1"))+header[key]+($.getProject().getMessageSourceAccessor().getMessage("response.zone_mate_verify2")))
            }else {
              warehouse = zone_basemodel[0].sou1;
              if (zone_basemodel[0].sou2 == 'WMS' || zone_basemodel[0].sou2 == 'wms') {
                // throw '区域['+ zone +']仅接收WMS出库数据，不能人工导入'
                // throw 'The region ['+ zone +'] only accept data from WMS system and you cannot manually import data for this region.'
                // throw '販売エリア['+ zone +']にWMSの出庫データのみが支持して、人工導入できません'
                var args = [zone];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.oversea_pod_input_msg_zonedata2", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.zone_wmscheck_verify1"))+zone+($.getProject().getMessageSourceAccessor().getMessage("response.zone_wmscheck_verify2")))
              }
              update_map.put("warehouse",warehouse);
              update_map.put("data_source","manual");
              update_map.put(key,header[key]);
            }
          }
        }
        if (key != 'wms_servprov' && key != 'WMS_SERVPROV' && key != 'servprov' && key != 'SERVPROV' && key != 'zone' && key != 'ZONE') {
          update_map.put(key,header[key]);
        }
      }
    }
    map.putAll(update_map);
    list.add(map);
  }
  //更新插入对比
  var insert_list = common.arrayList();
  var update_list = common.arrayList();
  var error_list = common.arrayList();
  logmsg("=========list=======" + list)

  for (var i = 0; i < list.length; i++) {
    var pod_no = list[i].pod_no;
    if (_isNullOrEmpty(pod_no)) {
      // 货单编号为空
      var check_list = $.queryService.select("lw_pod_lotline").eq("lotno",list[i].lotno).eq("zone",list[i].zone).eq("type",list[i].type).eq("power",list[i].power).eq("so",list[i].so).eq("totalvol",list[i].totalvol).eq("qty",list[i].qty).eq("data_source","manual").isNull("pod_no").findAll();
      var check_list2 = $.queryService.select("lw_pod_lotline_check").eq("lotno",list[i].lotno).eq("zone",list[i].zone).eq("type",list[i].type).eq("power",list[i].power).eq("so",list[i].so).eq("totalvol",list[i].totalvol).eq("qty",list[i].qty).findAll();

      if (check_list2.size() > 0) {
        // 有wms出库数据
        list[i].lw_pod_lotline_check_id = check_list2[0].id
        list[i].pod_no = check_list2[0].pod_no
      }
      if (check_list.size() <= 0) {
        insert_list.add(list[i]);
      }else if (check_list.size() == 1) {
        update_list.add(list[i]);
      }else {
        error_list.add(list[i]);
      }

    }else {
      // 货单编号不为空
      var check_list = $.queryService.select("lw_pod_lotline").eq("lotno",list[i].lotno).eq("pod_no",pod_no).eq("data_source","manual").findAll();
      if (check_list.size() <= 0) {
        check_list = $.queryService.select("lw_pod_lotline").eq("lotno",list[i].lotno).eq("zone",list[i].zone).eq("type",list[i].type).eq("power",list[i].power).eq("so",list[i].so).eq("totalvol",list[i].totalvol).eq("qty",list[i].qty).eq("data_source","manual").isNull("pod_no").findAll();
      }

      var check_list2 = $.queryService.select("lw_pod_lotline_check").eq("lotno",list[i].lotno).eq("pod_no",pod_no).findAll();

      if (check_list2.size() > 0) {
        // 有wms出库数据
        list[i].lw_pod_lotline_check_id = check_list2[0].id
      }

      if (check_list.size() <= 0) {
        insert_list.add(list[i]);
      }else if (check_list.size() == 1) {
        update_list.add(list[i]);
      }else {
        error_list.add(list[i]);
      }
    }
  }
  var message = '';
  var error_flag = false;
  if (insert_list.length > 0) {
    $.queryService.batchInsert("lw_pod_lotline",insert_list);
    var insert_msg = '第';
    for (var i = 0; i < insert_list.length; i++) {
      insert_msg = insert_msg + ',' + insert_list[i]._row_num;
    }
    insert_msg = insert_msg + '行新增成功;'
    message = message + insert_msg;
  }
  if (update_list.length > 0) {
    $.queryService.batchUpdate("lw_pod_lotline",update_list);
    var update_msg = '第';
    for (var i = 0; i < update_list.length; i++) {
      update_msg = update_msg + ',' + update_list[i]._row_num;
    }
    update_msg = update_msg + '行更新成功;'
    message = message + update_msg;
  }
  if (error_list.length > 0) {
    error_flag = true;
    var error_msg = '第';
    for (var i = 0; i < error_list.length; i++) {
      error_msg = error_msg + ',' + error_list[i]._row_num;
    }
    error_msg = error_msg + '行找到了多条相同柜号、区域、产品、功率、瓦数、数量的数据，更新失败;'
    message = message + error_msg;
  }

  if (error_flag) {
    response.code = 'error';
    response.message = message;
  }else {
    response.code = 'none';
    response.message = message;
  }
}

//批量上传POD
actions.pod_lotline_batch_upload = function($,namespace, request, response) {
  logmsg("===========pod_lotline_batch_upload========");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======rows=======" + rows);
  logmsg("=======aux=======" + aux);
  var update_list = common.arrayList();
  var upload_to_sign_time = 0;

  if (_isNullOrEmpty(aux) || _isNullOrEmpty(aux.file)) {
    // throw '请上传文件'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_empty_verify"))
  }
  if (_isNullOrEmpty(aux.eventdate)) {
    // throw '请填写签收时间'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
  }else {
    upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(aux.eventdate).getTime()))/(1000*60*60*24)).toFixed(2);
    if (upload_to_sign_time < 0) {
      // throw '签收时间不能晚于当前时间'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
    }
  }

  var file = aux.file;
  var file_list = file.split('|');
  logmsg("=======file_list=======" + file_list);
  for (var i = 0; i < file_list.length; i++) {
    // 文件格式校验
    var file_check = file_list[i].split('.');
    if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
      // throw '只能上传jpg/png/pdf类型文件'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
    }

    var files = file_list[i].split('=');
    if (files.length > 2) {
      // throw '文件名不能有=号'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
    }
    var file_name = files[0];
    var file_url = files[1];
    logmsg("=======file_name=======" + file_name);
    logmsg("=======file_url=======" + file_url);
    // 根据文件名匹配装箱数据
    var file_name_list = file_name.split('_');
    var lw_pod_lotline_list = common.arrayList();
    var lotno;  //lot号
    var qty;  //数量
    var leavetime; //出库日期
    if (file_name_list.length > 3) {
      // throw '文件名不合规，请按照[柜号_数量_日期]格式命名'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify2"))
    }else if (file_name_list.length == 3) {
      // 命名正确-柜号_数量_日期
      lotno = file_name_list[0];
      qty = file_name_list[1];
      leavetime = file_name_list[2].split('.')[0];
      if (leavetime) {
        try {
          var date_check = new Date(leavetime)
        } catch (e) {
          logmsg("=======leavetime=======" + leavetime);
          logmsg("=======e=======" + e);
          // throw '时间格式不正确'
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_date_verify"))
        }
      }
      var timeZone = new Date().getTimezoneOffset();
      logmsg("=======timeZone====1===" + timeZone);
      // var sql = "select * from tri_lw_pod_lotline where lotno = '"+ lotno +"' and qty = "+ qty +" and to_char(leavetime+1/3,'yyyy-mm-dd') = '"+ leavetime +"'";
      var sql = "select * from tri_lw_pod_lotline where lotno = '"+ lotno +"' and qty = "+ qty +" and to_char(leavetime-("+ timeZone +"/60/24),'yyyy-mm-dd') = '"+ leavetime +"'";
      lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
      logmsg("=======sql=======" + sql);
      logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'],quantity ['+ qty +'] and date ['+ leavetime +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, lotno, qty, leavetime];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty_time", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else if (lw_pod_lotline_list.size() > 1) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询到多条数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +'],quantity ['+ qty +'] and date['+ leavetime +']';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']によって、多数データが検索しました。人工で処理してください';
        var args = [file_name, lotno, qty, leavetime];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot_qty_time", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))
      }else {
        if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
          // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
          // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
          // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
          var args = [file_name];
          var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
          logmsg("=======msg=======" + msg);
          throw msg;

          throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
        }
      }
    }else if (file_name_list.length == 2) {
      // 柜号_数量
      lotno = file_name_list[0];
      qty = file_name_list[1].split('.')[0];
      // lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("lotno",lotno).eq("qty",qty).findAll();
      var sql = "select * from tri_lw_pod_lotline where lotno = '"+ lotno +"' and qty = "+ qty;
      lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
      logmsg("=======sql=======" + sql);
      logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'] and quantity ['+ qty +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, lotno, qty];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else if (lw_pod_lotline_list.size() > 1) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询到多条数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +'] and quantity ['+ qty +']';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']によって、多数データが検索しました。人工で処理してください';
        var args = [file_name, lotno, qty];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot_qty", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))

      }else {
        if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
          // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
          // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
          // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
          var args = [file_name];
          var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
          logmsg("=======msg=======" + msg);
          throw msg;

          throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
        }
      }
    }else if (file_name_list.length == 1) {
      // 柜号
      lotno = file_name_list[0].split('.')[0];
      lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("lotno",lotno).findAll();
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, lotno];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else if (lw_pod_lotline_list.size() > 1) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询到多条数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +']';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']によって、多数データが検索しました。人工で処理してください';
        var args = [file_name, lotno];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))
      }else {
        if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
          // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
          // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
          // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
          var args = [file_name];
          var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
          logmsg("=======msg=======" + msg);
          throw msg;

          throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
        }
      }
    }else {
      // throw '出错，请重试'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }

    // 查询到数据，开始处理
    lw_pod_lotline_list[0].sign_qty = lw_pod_lotline_list[0].qty;
    lw_pod_lotline_list[0].put("image_group",file_list[i]);
    lw_pod_lotline_list[0].put("pod_status","uploaded");
    lw_pod_lotline_list[0].put("sign_date",aux.eventdate);
    lw_pod_lotline_list[0].put("pod_update",common.now());
    lw_pod_lotline_list[0].put("upload_to_sign_time",upload_to_sign_time);
    $.queryService.createUpdate("lw_pod_lotline").eq("id",lw_pod_lotline_list[0].id)
      .set("image_group",file_list[i])
      .set("pod_status","uploaded")
      .set("sign_qty",lw_pod_lotline_list[0].qty)
      .set("sign_date",aux.eventdate)
      .set("pod_update",common.now())
      .set("pod_update_user",$.userName)
      .set("upload_to_sign_time",upload_to_sign_time)
      .update();
    // $.queryService.update("lw_pod_lotline",lw_pod_lotline_list[0],"image_group","pod_status","sign_qty","sign_date","pod_update","upload_to_sign_time")
    update_list.add(lw_pod_lotline_list[0]);
  }
  logmsg("==========update_list==========" + update_list)
  // $.queryService.batchUpdate("lw_pod_lotline", update_list, "image_group","pod_status","sign_qty","sign_date","pod_update","upload_to_sign_time");
  response.code = 'none';
  response.message = 'Operation completed.';
}

// pod_lot明细人工匹配WMS出库数据-打开panel
actions.obPodLotLineMatchOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  if (rows.length <= 0) {
    // throw '请勾选回单数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_verify"))
  }else if (rows.length > 1) {
    // throw '请勾选一条回单数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_choice_verify"))
  }

  //构造panel的数组数据
  var datas = $.queryService.select("lw_pod_lotline_check").eq("lotno",rows[0].lotno).eq("zone",rows[0].zone).eq("type",rows[0].type).eq("power",rows[0].power).eq("so",rows[0].so).eq("is_match","1").findAll();
  // .eq("totalvol",rows[0].totalvol)
  if (datas.size() <= 0) {
    // throw '根据勾选的回单，查询不到未人工匹配的出库数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_mate_verify"))
  }

	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
   'name': 'testData1',
   'value': {
		   rows: datas
	   }
  })
	response.appendData(common.arrayList({
  'rawEventName': 'testData1.showDialog',
  'rawEventData': 'data'
  }))
}

// pod_lot明细人工匹配WMS出库数据-确认
actions.obPodLotLineMatchConfirm = function($,namespace, request, response) {
  var aux = request.body.aux;
  logmsg("============aux============" + aux)
  var testData1 = aux.testData1;
  var rows = aux.rows;
  logmsg("============testData1============" + testData1)
  logmsg("============rows============" + rows)

  if (testData1.length <= 0) {
    // throw '请勾选需要匹配的出库数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_mate_wms_verify"))
  }else if (testData1.length > 1) {
    // throw '仅能勾选一条出库数据'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_mate_wms_choice_verify"))
  }else {
    // 构造更新数据
    for (var i = 0; i < rows.length; i++) {
      rows[i].lw_pod_lotline_check_id = testData1[0].id;
      rows[i].pod_no = testData1[0].pod_no;
    }
    $.queryService.batchUpdate("lw_pod_lotline",rows,"lw_pod_lotline_check_id","pod_no");
  }

  response.code = 'none';
  response.message = 'Matched successfully';
}

// 查看上传文件
actions.podLotLineViewPdf = function($,namespace, request, response) {
  var aux = request.body.aux;
  var rows = request.body.selectedRows;
  var inetAddress = InetAddress.getLocalHost();
  logmsg("==========inetAddress=========" + inetAddress);
	var logwireHost = $.preferenceService.getString("LogwireHost", null, null);
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
  // var host = 'http://10.40.38.130:8888';
  // if (inetAddress.toString().indexOf('217') >= 0) {
  //   host = 'http://10.32.140.217:8888'
  // }
  logmsg("============rows============" + rows)
  logmsg("============aux============" + aux)

  if (rows.length <= 0) {
    // throw '出错，请刷新后重试'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
  }
  var image_group = rows[0].image_group;
  if (_isNullOrEmpty(image_group)) {
    // throw '出错，请刷新后重试'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
  }

  var file_list = image_group.split('|');
  logmsg("============image_group============" + image_group)
  logmsg("============file_list============" + file_list)
  var url_list = common.arrayList();
  for (var i = 0; i < file_list.length; i++) {
    // var url = host + '/api/doc/get/' + file_list[i].split("=")[1]
    var url = 'http://otmlw.trinasolar.com/api/doc/get/' + file_list[i].split("=")[1];
    if (otmHost.indexOf('otm.trinasolar')<0) {
      url = logwireHost + '/api/doc/get/' + file_list[i].split("=")[1]
    }
    logmsg("============url============" + url);
    // response.code = "open";
    // response.data = {
    //   url:url
    // }
    var url_map = common.hashMap();
    url_map.put("url",url);
    url_list.add(url_map);
  }
  logmsg("============url_list============" + url_list);
  response.setCode('open')
  if (url_list.length ==1) {
    response.appendData(url_list[0])
  }else if (url_list.length > 1) {
    response.appendData(url_list)
    for (var i = 0; i < url_list.length-1; i++) {
      response.appendCode('open')
    }
  }
}

// 更改语言环境
actions.changeLanguageByMyself = function($,namespace, request, response) {
  var aux = request.body.aux;
  var rows = request.body.selectedRows;
  var language = aux.language;
  var userNmae = $.userName;
  logmsg("============language============" + language);
  logmsg("============userNmae============" + userNmae);

  var check = $.queryService.select("preference").eq("key","client.language").eq("scope","user").eq("object",userNmae).findAll();
  logmsg("============check============" + check);
  for (var i = 0; i < check.length; i++) {
    $.queryService.delete("preference",check[i].id);
  }
  var insert_map = common.hashMap();
  insert_map.put("key","client.language")
  insert_map.put("scope","user")
  insert_map.put("object",userNmae)
  insert_map.put("type","string")
  insert_map.put("value",language)
  $.queryService.insert("preference",insert_map);
  response.code = 'none';
  response.message = 'Saved'
}
//批量上传POD(使用集装箱号匹配)
actions.pod_lotline_batch_upload_by_containerNo = function($,namespace, request, response) {
  logmsg("===========pod_lotline_batch_upload_by_containerNo========");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======rows=======" + rows);
  logmsg("=======aux=======" + aux);
  var update_list = common.arrayList();
  var upload_to_sign_time = 0;

  if (_isNullOrEmpty(aux) || _isNullOrEmpty(aux.file)) {
    // throw '请上传文件'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_empty_verify"))
  }
  if (_isNullOrEmpty(aux.eventdate)) {
    // throw '请填写签收时间'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
  }else {
    upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(aux.eventdate).getTime()))/(1000*60*60*24)).toFixed(2);
    if (upload_to_sign_time < 0) {
      // throw '签收时间不能晚于当前时间'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
    }
  }

  var file = aux.file;
  var file_list = file.split('|');
  logmsg("=======file_list=======" + file_list);
  for (var i = 0; i < file_list.length; i++) {
    // 文件格式校验
    var file_check = file_list[i].split('.');
    if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
      // throw '只能上传jpg/png/pdf类型文件'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
    }

    var files = file_list[i].split('=');
    if (files.length > 2) {
      // throw '文件名不能有=号'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
    }
    var file_name = files[0];
    var file_url = files[1];
    logmsg("=======file_name=======" + file_name);
    logmsg("=======file_url=======" + file_url);
    // 根据文件名匹配装箱数据
    var file_name_list = file_name.split('_');
    var lw_pod_lotline_list = common.arrayList();
    var containerno;  //集装箱号
    var qty;  //数量
    var leavetime; //出库日期
    if (file_name_list.length > 3) {
      // throw '文件名不合规，请按照[集装箱号_数量_日期]格式命名'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify3"))
    }else if (file_name_list.length == 3) {
      // 命名正确-集装箱号_数量_日期
      containerno = file_name_list[0];
      qty = file_name_list[1];
      leavetime = file_name_list[2].split('.')[0];
      if (leavetime) {
        try {
          var date_check = new Date(leavetime)
        } catch (e) {
          logmsg("=======leavetime=======" + leavetime);
          logmsg("=======e=======" + e);
          // throw '时间格式不正确'
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_date_verify"))
        }
      }
      var timeZone = new Date().getTimezoneOffset();
      logmsg("=======timeZone====1===" + timeZone);
      // var sql = "select * from tri_lw_pod_lotline where containerno = '"+ containerno +"' and qty = "+ qty +" and to_char(leavetime+1/3,'yyyy-mm-dd') = '"+ leavetime +"'";
      var sql = "select * from tri_lw_pod_lotline where containerno = '"+ containerno +"' and qty = "+ qty +" and to_char(leavetime-("+ timeZone +"/60/24),'yyyy-mm-dd') = '"+ leavetime +"'";
      lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
      logmsg("=======sql=======" + sql);
      logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'],quantity ['+ qty +'] and date ['+ leavetime +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, containerno, qty, leavetime];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty_time1", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_container_verify"))+containerno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else {
        //验证是否重复上传pod
        for (var j = 0; j < lw_pod_lotline_list.length; j++) {
          if (lw_pod_lotline_list[j].pod_status != 'unuploaded' && lw_pod_lotline_list[j].pod_status != 'returned') {
            var args = [file_name];
            var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
            logmsg("=======msg=======" + msg);
            throw msg;

            throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
          }
        }

      }
    }else if (file_name_list.length == 2) {
      // 集装箱号_数量
      containerno = file_name_list[0];
      qty = file_name_list[1].split('.')[0];
      // lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("containerno",containerno).eq("qty",qty).findAll();
      var sql = "select * from tri_lw_pod_lotline where containerno = '"+ containerno +"' and qty = "+ qty;
      lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
      logmsg("=======sql=======" + sql);
      logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'] and quantity ['+ qty +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, containerno, qty];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_container_qty", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_container_verify"))+containerno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else {
        for (var k = 0; k < lw_pod_lotline_list.length; k++){
          if (lw_pod_lotline_list[k].pod_status != 'unuploaded' && lw_pod_lotline_list[k].pod_status != 'returned') {
            // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
            // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
            // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
            var args = [file_name];
            var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
            logmsg("=======msg=======" + msg);
            throw msg;

            throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
          }
        }

      }
    }else if (file_name_list.length == 1) {
      // 柜号
      containerno = file_name_list[0].split('.')[0];
      lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("containerno",containerno).findAll();
      if (lw_pod_lotline_list.size() <= 0) {
        // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询不到数据，请人工处理';
        // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +']. Please correct or upload this file manually.';
        // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']により、対応データが検索できないので、人工処理してください';
        var args = [file_name, containerno];
        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_container", args, "默认内容");
        logmsg("=======msg=======" + msg);
        throw msg;

        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
      }else {
        for (var l = 0; l < lw_pod_lotline_list.length; l++){
          if (lw_pod_lotline_list[l].pod_status != 'unuploaded' && lw_pod_lotline_list[l].pod_status != 'returned') {
            // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
            // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
            // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
            var args = [file_name];
            var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
            logmsg("=======msg=======" + msg);
            throw msg;

            throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
          }
        }
      }
    }else {
      // throw '出错，请重试'
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }

    // 查询到数据，开始处理
    for (var m = 0; m < lw_pod_lotline_list.length; m++) {
      lw_pod_lotline_list[m].sign_qty = lw_pod_lotline_list[m].qty;
      lw_pod_lotline_list[m].put("image_group",file_list[i]);
      lw_pod_lotline_list[m].put("pod_status","uploaded");
      lw_pod_lotline_list[m].put("sign_date",aux.eventdate);
      lw_pod_lotline_list[m].put("pod_update",common.now());
      lw_pod_lotline_list[m].put("upload_to_sign_time",upload_to_sign_time);
      $.queryService.createUpdate("lw_pod_lotline").eq("id",lw_pod_lotline_list[m].id)
          .set("image_group",file_list[i])
          .set("pod_status","uploaded")
          .set("sign_qty",lw_pod_lotline_list[m].qty)
          .set("sign_date",aux.eventdate)
          .set("pod_update",common.now())
          .set("pod_update_user",$.userName)
          .set("upload_to_sign_time",upload_to_sign_time)
          .update();
      // $.queryService.update("lw_pod_lotline",lw_pod_lotline_list[0],"image_group","pod_status","sign_qty","sign_date","pod_update","upload_to_sign_time")
      update_list.add(lw_pod_lotline_list[m]);
    }
  }
  logmsg("==========update_list==========" + update_list)
  response.code = 'none';
  response.message = 'Operation completed.';
}

//pod签收日期--批量更新
actions.podSignDateUpdatePanelSubmit = function($,namespace, request, response) {
  logmsg("=======podSignDateUpdatePanelSubmit========");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======aux========" + aux);
  var sign_date = aux.sign_date
  if (_isNullOrEmpty(sign_date)) {
    // 请选择签收时间
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_verify"))
  }
  //构造更新语句
  var nowDate = common.now();
  var userName = $.userName;
  var upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(sign_date).getTime()))/(1000*60*60*24)).toFixed(2);
  if (upload_to_sign_time < 0) {
    // throw '签收时间不能晚于当前时间'
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
  }
  for (var i = 0; i < rows.length; i++) {
    rows[i].sign_date = sign_date;
    rows[i].sign_date_change_date = nowDate;
    rows[i].sign_date_change_user = userName;
  }
  logmsg("=======rows========" + rows);

  $.queryService.batchUpdate("lw_pod_lotline",rows,"sign_date","sign_date_change_date","sign_date_change_user");

  //返回信息
  response.code = "none";
  response.message ="success";
}

// 批量导入更新签收日期
actions.pod_lotline_import_sign = function ($,ns,request, response) {
  var rows = request.getBody().selectedRows;//Excel里所有的行
  var update_list = common.arrayList();
  var nowDate = common.now();
  var userName = $.userName;

  for (var i = 0; i < rows.length; i++) {
     var row = rows[i].header
     var lotno = row.lotno;
     var qty = row.qty;
     var so = row.so;
     var sign_date = row.sign_date;

     if (_isNullOrEmpty(sign_date)) {
       // 请填写签收时间
       throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
     }
     var upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(sign_date).getTime()))/(1000*60*60*24)).toFixed(2);
     if (upload_to_sign_time < 0) {
       // throw '签收时间不能晚于当前时间'
       throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
     }

     var checkData = $.queryService.select("lw_pod_lotline").eq("lotno",lotno).eq("qty",qty).eq("so",so).findAll();
     for (var j = 0; j < checkData.length; j++) {
       if (checkData[j].pod_status != 'approved' && checkData[j].pod_status != 'returned' && checkData[j].pod_status != 'uploaded' && checkData[j].pod_status != 'submitted') {
         break;
       }
       if (_isNullOrEmpty(checkData[j].image_group)) {
         break;
       }
       checkData[j].sign_date = sign_date;
       checkData[j].sign_date_change_date = nowDate;
       checkData[j].sign_date_change_user = userName;
       update_list.add(checkData[j])
     }
  }
  if (update_list.length > 0) {
    $.queryService.batchUpdate("lw_pod_lotline",update_list,"sign_date","sign_date_change_date","sign_date_change_user");
  }

  //返回信息
  response.code = "none";
  response.message ="success";
}
// pod关闭/打开
actions.lw_pod_lotline_open = function($,namespace, request, response) {
  var rows = request.body.selectedRows;

  if (rows.length <= 0) {
    throw '请勾选数据操作';
  }

  var ids_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    ids_list.add(row.id);
  }

  if (rows[0].pod_status=='unuploaded') {
    //关闭
    $.queryService.createUpdate("lw_pod_lotline").in("id",ids_list).set("pod_status","closed").update();
  }else {
    // 打开
    $.queryService.createUpdate("lw_pod_lotline").in("id",ids_list).set("pod_status","unuploaded").update();
  }
}