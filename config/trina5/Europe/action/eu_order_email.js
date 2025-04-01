/**
* 欧洲订单发放同时，推送邮件信息；
* 订单信息row;一个订单对应一封邮件，系统不会合并到一个邮件里
* @auth hss
*/
common.eu_order_send_email = function ($, row, ownerEmail, workMap) {
   var emailList = common.arrayList();
   var emailFlag ="";
    try{
        /*出仓、销售并分销
         *港口直发、销售并分销
         *港口直发、销售并直销; 
         *注意：三种发送条件，邮件主题、正文内容、邮件附件保持一致，只是收件人不一样;
         */
      var title="EU"+row.channel+":"+row.customer_name+"--"+ row.customer_pi_real+"--"+ row.inco_term+"--"+row.release_count;
      
      //具体内容
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
         content += "<h4>Hi,</h4>"
         content += "<h4>It’s the "+row.release_count+" to release goods to --"+row.customer_name+"----PI:"+row.customer_pi_real+"----with "+row.inco_term+" The Commercial Invoice and Packing List are attached. Please check the information, thanks.：</h4>"
         //表单数据，获取订单明细行数据：
         var orderLineList = $.queryService.select("in_order_line").eq("order_id",row.id).findAll();
         content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
         "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap; height: 50px;' >orderNO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Channel</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Date</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' >HQ</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Agent</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Owner</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Stock</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' >Inter-Company PO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' >Release Batch</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Batch</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Type</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Power</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>QTY</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Watts</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Location</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Customer</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Customer PI</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Terms</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>TSW SO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' >Delivery Line Number</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>TAX code</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>TLB_SO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#00BFFF'>Number of Releases</th>"+
         "</tr>";
         //循环拼接数据
         orderLineList.forEach(function (lin) {
             var datas =common.formatDateTime(lin.request_release_date, "yyyy/MM/dd")
              var interCompanyPo =lin.inter_company_po==null?"":lin.inter_company_po;
              var power=lin.power==null?"":lin.power;
              var qty=lin.qty==null?"":lin.qty;
              var watts=lin.watts==null?"":lin.watts;
              var location=lin.location==null?"":lin.location;
              var customerName = row.customer_name==null?"":row.customer_name;
              var customerPiNo =lin.customer_pi_no==null?"":lin.customer_pi_no;
              var soNo = lin.so_no==null?"":lin.so_no;
              var soTax=lin.so_tax==null?"": lin.so_tax;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 8px;'>"+ lin.order_no +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.channel +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ datas +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ "" +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.agent_name +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.owner +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.wms_stock  +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ interCompanyPo +"</td>"+
            "<td  style='border:0.5px solid #000000';word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.releases_batch  +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.lot_no+"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.product +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ power +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ qty +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ watts +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ location +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ customerName+"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ customerPiNo +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.inco_term +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ soNo +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ "" +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ soTax +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ "" +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.release_count+"</td>"+
            "</tr>";

         });
         content = content + "</table>"
         content = content + "</body></html>"
         //附件内容TODO
         //查询附件明细
         var docs = common.arrayList();
         var orderAttList = $.queryService.select("in_order_attachment").eq("order_id",row.id).findAll();
         orderAttList.forEach(function (aux) {
            var pairs = aux.attachment.split('|'); // 按照'|'拆分
            logger.info("pairs===="+pairs)
            pairs.forEach(function(img) {
               var image = img.split('='); // 按照'='拆分
               docs.add(image[1]);//logwire文件code集合
            });
         });
         
            //1、固定1: 欧洲物流组全体
            //2、固定2: Wang_YanJiao TS/SA(王艳姣) <yanjiao.wang@trinasolar.com>; Huang_YaLu TS(黄雅璐) yalu.huang@trinasolar.com;
            if(workMap.get("LOGISTICS_TEAM")!=null){
                 //查询工作组邮箱
                  emailList.add(workMap.get("LOGISTICS_TEAM"));
            }
            //3、TSW Owner的值对应用户邮箱
            if(!common.isNullOrEmptyNew(ownerEmail)){
                emailList.add(ownerEmail);
            }
            //如果是直营的，需要加上：全体欧洲直销运营组
            if(row.channel=="UTILITY" && workMap.get("UTILITY_TEAM")!=null ){
               emailList.add(workMap.get("UTILITY_TEAM"));

            }
            //4、信控财务: 截取订单表头PI值,第一个“”-“”前面的内容
            var result="";
            if(!common.isNullOrEmptyNew(row.customer_pi_real)){
               result =  row.customer_pi_real.split('-');
            }
            if(result=="TSW" && workMap.get("TSW")!=null){
               emailList.add(workMap.get("TSW"));

            }else if(result=="TSP" && workMap.get("TSP")!=null){
               emailList.add(workMap.get("TSP"));

            }else if(result=="TLB" && workMap.get("TLB")!=null){
               emailList.add(workMap.get("TLB"));

            }else if(result=="TIL" && workMap.get("TIL")!=null){
               emailList.add(workMap.get("TIL"));
            }
            //如果没有联系发送失败
            if(emailList.size==0){
                return;
            }
      logger.info("emailList=========="+emailList.size);
      //每个订单发送一次
       messageEmailService.send(title, content, emailList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
         emailFlag="1"
       }catch(e){
          emailFlag="1"
       logger.info("邮件发送失败===:"+e.toString());
     }
    return  emailFlag;
}


actions.eu_order_send_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
     //=======查询用户信息、邮箱=======
     var userMap = common.hashMap();
     var usetList = $.queryService.select("user").findAll()
     usetList.forEach(function(usr){
        userMap.put(usr.common_name,usr.email);
     })
     //====查询所有邮箱组信息=======
     var workMap= common.hashMap();
     var emailGroup = $.queryService.select("eu_email_group").findAll();
     emailGroup.forEach(function(gp){
        workMap.put(gp.work_group,gp.email);
     })
    //===循环处理托盘信息====
    rows.forEach(function(row){
      var emailFlag;
      var emailD = userMap.get(row.owner);//获取邮箱
      if(row.lane_type=="Outbound" && row.business_type=="Sales" && row.channel=="DISTRIBUTION" ){
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         if(common.isNullOrEmptyNew(emailD) && row.lane_type=="Outbound"){
                 throw "Owner对应邮箱不存在!";
         }
         emailFlag =  common.eu_order_send_email($, row, emailD, workMap);//调用发送邮件公共方法

      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
         //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
         //渠道为分销、直销--hss 20250401
         if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
            emailFlag = common.eu_order_send_email($, row, emailD, workMap);
         }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();
    })
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



// 修改船期提醒邮件附件
common.tm_shipping_schedule_email_attachment111 = function($,data,ob_id_str){
   // 1、构造填入数据
   // 2、构造excel
   // 一、创建工作簿
   var workbook = new HSSFWorkbook();  //创建工作簿
   var sheet1 = workbook.createSheet('修改船期'); //创建sheet页
   sheet1.setColumnWidth(0, 18*256);  //列宽
   sheet1.setColumnWidth(1, 16*256);  //列宽
   sheet1.setColumnWidth(2, 16*256);  //列宽
   sheet1.setColumnWidth(3, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
   sheet1.setColumnWidth(4, 20*256);  //列宽
   sheet1.setColumnWidth(5, 16*256);  //列宽
   sheet1.setColumnWidth(6, 16*256);  //列宽
   sheet1.setColumnWidth(7, 16*256);  //列宽
   sheet1.setColumnWidth(8, 16*256);  //列宽
   sheet1.setColumnWidth(9, 16*256);  //列宽
   sheet1.setColumnWidth(10, 16*256);  //列宽
   sheet1.setColumnWidth(11, 16*256);  //列宽
   sheet1.setColumnWidth(12, 16*256);  //列宽
   sheet1.setColumnWidth(13, 16*256);  //列宽
   sheet1.setColumnWidth(14, 16*256);  //列宽
   sheet1.setColumnWidth(15, 16*256);  //列宽
   sheet1.setColumnWidth(16, 16*256);  //列宽
   sheet1.setColumnWidth(17, 16*256);  //列宽
   sheet1.setColumnWidth(18, 16*256);  //列宽
   sheet1.setColumnWidth(19, 16*256);  //列宽
   sheet1.setColumnWidth(20, 16*256);  //列宽
   sheet1.setColumnWidth(21, 16*256);  //列宽
   sheet1.setColumnWidth(22, 16*256);  //列宽
   sheet1.setColumnWidth(23, 26*256);  //列宽
   sheet1.setColumnWidth(24, 16*256);  //列宽
   sheet1.setColumnWidth(25, 16*256);  //列宽
   sheet1.setColumnWidth(26, 16*256);  //列宽
   sheet1.setColumnWidth(27, 16*256);  //列宽
   sheet1.setColumnWidth(28, 16*256);  //列宽
   sheet1.setColumnWidth(29, 16*256);  //列宽
   sheet1.setColumnWidth(30, 12*256);  //列宽
   sheet1.setColumnWidth(31, 16*256);  //列宽
   sheet1.setColumnWidth(32, 16*256);  //列宽
   sheet1.setColumnWidth(33, 46*256);  //列宽
   sheet1.setColumnWidth(34, 16*256);  //列宽
   sheet1.setColumnWidth(35, 16*256);  //列宽
   sheet1.setColumnWidth(36, 16*256);  //列宽
   sheet1.setColumnWidth(37, 16*256);  //列宽
   sheet1.setColumnWidth(38, 16*256);  //列宽
   sheet1.setColumnWidth(39, 16*256);  //列宽
   sheet1.setColumnWidth(40, 16*256);  //列宽
   sheet1.setColumnWidth(41, 100*256);  //列宽
   sheet1.setColumnWidth(42, 16*256);  //列宽
   sheet1.setColumnWidth(43, 16*256);  //列宽

   // 二、创建合并单元格对象
   // 三、设置style
   // 四、填充数据
   // a、首行数据订单类型
   var row0 = sheet1.createRow(0);  //第一行
   var cell0Value_list = ["基础订单号","销售区域","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","订舱确认时间","船公司","船名船次","驳船船名船次","提单号","订舱号","预计开船时间","目的港免箱期","预计装箱时间","预计到港时间","预计开港日期","预计截港日期","备注","委托货代","明细行号","LotNo","CTR","Type","Power","Qty","托数","片源","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话","账套","终端客户","GPI","装箱人员","订舱人员","更新记录","要求ETD","要求ETA"];
   var value_title_list = ["order_base_no","region","channel","customer","opi_number","log_work_group","inco_term","s_port","d_port","event_date","shipowner","m_vsl_voy","s_vsl_voy","bl_no","booking_no","etd","destination_port_free_date","early_pickup_date","eta","epo","epc","booking_remark","carrier","order_base_line_no","lot_no","ctr","type","power","qty","pallets","pcs_source","province","city","description","source_contact_name","source_contact_tel","ac_set","terminal","gpi_no","zx_user","dc_user","change_messages","require_etd","require_eta"];
   var cell0Value_count = 0;
   var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
   var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
   cell0Value_list.forEach(function(cell0Value){
       var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
       if(cell0Value_count>22){
           row0_cell.setCellStyle(cell0Style2);
       }else {
           row0_cell.setCellStyle(cell0Style1);
       }
       row0_cell.setCellValue(cell0Value);
       cell0Value_count++;
   })
   // b、数据行
   var rowNum = 1;
   var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
   for (var i = 0; i < data.length; i++) {
       // 创建数据行对象
       var rown = sheet1.createRow(rowNum);
       // 根据顺序设置style及填写数据
       for (var k = 0; k < value_title_list.length; k++) {
           var rown_cellk = rown.createCell(k);
           rown_cellk.setCellStyle(cellStyle);
           logmsg("=======value_title_list[k]========" + value_title_list[k])
           logmsg("==========data[i]=========" + data[i])
           logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
           var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
           logmsg("==========value=========" + value)
           rown_cellk.setCellValue(value);
       }
       rowNum++;
   }
   // 返回文件信息
   var outstream = new ByteArrayOutputStream();
   workbook.write(outstream);
   workbook.close();
   var file_return = common.hashMap();
   file_return.put("filename","修改船期.xls");
   file_return.put("outstream",outstream);
   return file_return;
}